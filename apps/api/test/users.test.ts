import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'bun:test'
import { treaty } from '@elysia/eden'
import { userResponse } from '@tc96/users'
import { sql } from 'drizzle-orm'
import { createApiApp } from '../src/app'
import { createTestDb } from '@tc96/database/testing'
import { createOrganization, createTestAuth, operator, signedInCookie, signInCookie } from './test-auth'

// The whole api in-process: the app on PGlite, migrated by @tc96/database, called through Eden with
// no network and no port. The same client type the admin uses.
//
// Every users route asks for a `user` permission (AUTHZ-01): each test runs signed in as `operator`, the users row 1
// (signed up in beforeEach), owner of the organization it creates there, active in its session. The users a test
// creates start at id 2.

let db: Awaited<ReturnType<typeof createTestDb>>
let cookie: string
let organizationId: string
beforeAll(async () => {
  db = await createTestDb()
})
beforeEach(async () => {
  await db.execute(sql`truncate table users, organizations restart identity cascade`)
  cookie = await signedInCookie(app())
  organizationId = await createOrganization(app(), cookie, 'operators')
})
afterAll(() => db.$client.close())

const app = () => createApiApp({ db, auth: createTestAuth(db) })
const api = () => treaty(app(), { headers: { cookie } })
const raw = (path: string, init: RequestInit = {}) =>
  app().handle(new Request(`http://localhost${path}`, { ...init, headers: { ...init.headers, cookie } }))
const ada = { name: 'Ada Lovelace', email: 'ada@example.com' }

describe('POST /users', () => {
  test('creates with 201 and a Location, and answers only the public fields', async () => {
    const res = await raw('/users', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(ada),
    })
    expect(res.status).toBe(201)
    expect(res.headers.get('location')).toBe('/users/2')
    expect(Object.keys((await res.json()) as object).sort()).toEqual(Object.keys(userResponse.shape).sort())
  })

  test('answers 409 for an email in use and 422 for a field the caller may not set', async () => {
    await api().users.post(ada)
    expect((await api().users.post({ ...ada, name: 'Other' })).status).toBe(409)
    const res = await raw('/users', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ ...ada, id: 9 }),
    })
    expect(res.status).toBe(422)
    expect(res.headers.get('content-type')).toStartWith('application/problem+json')
  })
})

describe('GET /users', () => {
  test('answers a page, in id order, with the total and whether more follow', async () => {
    for (const n of [1, 2, 3]) await api().users.post({ name: `User ${n}`, email: `u${n}@example.com` })
    const { data } = await api().users.get({ query: { limit: 2, offset: 1 } })
    expect(data?.items.map((user) => user.name)).toEqual(['User 1', 'User 2'])
    expect(data).toMatchObject({ total: 4, hasMore: true })
  })

  test('refuses a bad query with a 422', async () => {
    expect((await raw('/users?limit=0')).status).toBe(422)
  })
})

describe('GET, PATCH and DELETE /users/:id', () => {
  test('reads, changes and removes one user, and answers 404 once it is gone', async () => {
    await api().users.post(ada)
    expect((await api().users({ id: 2 }).get()).data).toMatchObject(ada)
    expect((await api().users({ id: 2 }).patch({ name: 'Ada King' })).data).toMatchObject({ name: 'Ada King' })
    expect((await api().users({ id: 2 }).patch({})).status).toBe(422)
    expect((await api().users({ id: 2 }).delete()).status).toBe(204)
    expect((await api().users({ id: 2 }).get()).status).toBe(404)
  })
})

describe('AUTHZ-01: the role in the active organization decides who manages users', () => {
  // Pinned on purpose (usersModule's doc comment): owner and admin manage users, member does not, so access cannot
  // widen or narrow by accident. It replaces the provisional rule of #69, "any session manages users".
  const other = { name: 'Ada Lovelace', email: 'ada@example.com', password: 'x'.repeat(12) }

  // Ada (row 2) signs up, joins the operator's organization with `role`, and signs in again: a new session, with that
  // organization active.
  const signedInAs = async (role: 'admin' | 'member') => {
    const auth = createTestAuth(db)
    const { user } = await auth.api.signUpEmail({ body: other })
    await auth.api.addMember({ body: { userId: user.id, role, organizationId } })
    return treaty(app(), { headers: { cookie: await signInCookie(app(), other) } })
  }
  const page = { query: { limit: 20, offset: 0 } }
  const forbidden = (detail: string) => ({ type: 'about:blank', title: 'Forbidden', status: 403, detail })

  test('an admin lists, changes and deletes another user', async () => {
    const asAdmin = await signedInAs('admin')
    await api().users.post({ name: 'Linus', email: 'linus@example.com' })

    expect((await asAdmin.users.get(page)).data?.total).toBe(3)
    const patched = await asAdmin.users({ id: 3 }).patch({ name: 'Linus T.' })
    expect(patched.status).toBe(200)
    expect(patched.data).toMatchObject({ id: 3, name: 'Linus T.' })
    expect((await asAdmin.users({ id: 3 }).delete()).status).toBe(204)
    // The operator, row 1, is untouched.
    expect((await api().users({ id: 1 }).get()).data).toMatchObject({ id: 1, email: operator.email })
  })

  test("a member gets 403 Problem Details on every users route, even on another user's id, and nothing changes", async () => {
    const asMember = await signedInAs('member')
    const answers = [
      await asMember.users.post({ name: 'Mallory', email: 'mallory@example.com' }),
      await asMember.users.get(page),
      await asMember.users({ id: 1 }).get(),
      await asMember.users({ id: 1 }).patch({ name: 'Mallory' }),
      await asMember.users({ id: 1 }).delete(),
    ]
    expect(answers.map(({ status }) => status)).toEqual([403, 403, 403, 403, 403])
    expect(answers.map(({ error }) => error?.value)).toEqual(
      ['create', 'list', 'read', 'update', 'delete'].map((action) => forbidden(`Missing permission user:${action}`)),
    )
    const { data } = await api().users.get(page)
    expect(data?.items.map(({ id, name }) => ({ id, name }))).toEqual([
      { id: 1, name: operator.name },
      { id: 2, name: other.name },
    ])
  })

  test('a user with no organization gets 403; once it creates one, it is the owner and gets through', async () => {
    const fresh = await signedInCookie(app(), other)
    const asFresh = treaty(app(), { headers: { cookie: fresh } })
    const before = await asFresh.users.get(page)
    expect(before.status).toBe(403)
    expect(before.error?.value).toEqual(forbidden('No active organization'))

    await createOrganization(app(), fresh, 'ada-ltd')
    expect((await asFresh.users.get(page)).status).toBe(200)
  })
})

describe('without a session', () => {
  test('every users route answers 401 in Problem Details, and nothing changes', async () => {
    await api().users.post(ada)
    const anonymous = treaty(app())
    const answers = [
      await anonymous.users.post({ name: 'Mallory', email: 'mallory@example.com' }),
      await anonymous.users.get({ query: { limit: 20, offset: 0 } }),
      await anonymous.users({ id: 2 }).get(),
      await anonymous.users({ id: 2 }).patch({ name: 'Mallory' }),
      await anonymous.users({ id: 2 }).delete(),
    ]
    for (const { status, error } of answers) {
      expect(status).toBe(401)
      expect(error?.value).toEqual({ type: 'about:blank', title: 'Unauthorized', status: 401 })
    }
    const { data } = await api().users.get({ query: { limit: 20, offset: 0 } })
    expect(data?.items.map(({ name }) => name)).toEqual([operator.name, ada.name])
  })
})

describe('GET /health', () => {
  test('is ok', async () => {
    expect((await api().health.get()).data).toEqual({ status: 'ok' })
  })
})
