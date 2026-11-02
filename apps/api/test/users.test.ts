import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'bun:test'
import { treaty } from '@elysia/eden'
import { members, organizations } from '@tc96/database/schemas'
import { createTestDb } from '@tc96/database/testing'
import { userResponse } from '@tc96/users'
import { sql } from 'drizzle-orm'
import { createAdapters } from '../src/adapters'
import { createApiApp } from '../src/app'
import { createCaller, signIn } from './caller'
import { createTestAuth, TEST_WEB_URL } from './test-auth'

// The whole api in-process: the app on PGlite, migrated by @tc96/database. Which user a caller may read or write
// is in workspaces.test.ts; here, the shape of the answers. Every /users route needs a session in a workspace.

let db: Awaited<ReturnType<typeof createTestDb>>
beforeAll(async () => {
  db = await createTestDb()
})
beforeEach(async () => {
  await db.execute(sql`truncate table users, organizations restart identity cascade`)
})
afterAll(() => db.$client.close())

const deps = () => ({ db, auth: createTestAuth(db), storage: null, adapters: createAdapters() })
const ada = { name: 'Ada Lovelace', email: 'ada@example.com', password: 'correct horse battery' }

// Ada signs up and owns a workspace; her cookie is what every request carries.
const signedIn = async () => {
  const call = createCaller(deps())
  const cookie = await signIn(call, ada)
  const [org] = await db.insert(organizations).values({ name: 'Acme', slug: 'acme' }).returning()
  await db.insert(members).values({ organizationId: org!.id, userId: 1, role: 'owner' })
  return { call, cookie }
}

describe('creating a user', () => {
  test('is not a route of /users: Better Auth creates every user, with an account', async () => {
    const { call, cookie } = await signedIn()
    const res = await call({ method: 'POST', path: '/users', body: ada, cookie })
    expect(res.status).toBe(404)
    expect(res.headers.get('content-type')).toStartWith('application/problem+json')
  })
})

describe('GET /users', () => {
  test('answers a page with the total and whether more follow', async () => {
    const { call, cookie } = await signedIn()
    const res = await call({ method: 'GET', path: '/users?limit=1&offset=0', cookie })
    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({ total: 1, hasMore: false })
  })

  test('refuses a bad query with a 422 whose errors[].path is a list', async () => {
    const { call, cookie } = await signedIn()
    const res = await call({ method: 'GET', path: '/users?limit=0', cookie })
    expect(res.status).toBe(422)
    const { errors } = res.body as { errors: { path: string[] }[] }
    expect(errors[0]?.path).toEqual(['limit'])
  })
})

describe('GET and PATCH /users/:id', () => {
  test('reads and changes the own user, and a bad id is a 422', async () => {
    const { call, cookie } = await signedIn()
    expect((await call({ method: 'GET', path: '/users/1', cookie })).body).toMatchObject({ email: ada.email })
    const patched = await call({ method: 'PATCH', path: '/users/1', cookie, body: { name: 'Ada King' } })
    expect(patched.body).toMatchObject({ name: 'Ada King' })
    expect((await call({ method: 'PATCH', path: '/users/1', cookie, body: {} })).status).toBe(422)
    expect((await call({ method: 'GET', path: '/users/abc', cookie })).status).toBe(422)
  })

  test('refuses a field the caller may not set with a 422 problem', async () => {
    const { call, cookie } = await signedIn()
    const res = await call({ method: 'PATCH', path: '/users/1', cookie, body: { emailVerified: true } })
    expect(res.status).toBe(422)
    expect(res.headers.get('content-type')).toStartWith('application/problem+json')
  })

  test('the e-mail is read-only: an email key is refused and the e-mail stays (AC-49)', async () => {
    const { call, cookie } = await signedIn()
    const res = await call({ method: 'PATCH', path: '/users/1', cookie, body: { email: 'new@example.com' } })
    expect(res.status).toBe(422)
    const both = await call({ method: 'PATCH', path: '/users/1', cookie, body: { name: 'Ada King', email: 'x@y.com' } })
    expect(both.status).toBe(422)
    expect((await call({ method: 'GET', path: '/users/1', cookie })).body).toMatchObject({ email: ada.email })
  })

  test('a 422 echoes no input: a hostile unknown key never comes back', async () => {
    const { call, cookie } = await signedIn()
    const hostile = '<img src=x onerror=alert(1)>'
    const body = await call({ method: 'PATCH', path: '/users/1', cookie, body: { [hostile]: 1 } })
    const query = await call({ method: 'GET', path: `/users?${encodeURIComponent(hostile)}=1`, cookie })
    for (const res of [body, query]) {
      expect(res.status).toBe(422)
      expect(JSON.stringify(res.body)).not.toContain('onerror')
      const { errors } = res.body as { errors: { path: string[]; message: string }[] }
      expect(errors.every((e) => Array.isArray(e.path))).toBe(true)
    }
  })

  test('no session is a 401 before any validation, even with a bad body or id', async () => {
    const { call } = await signedIn()
    expect((await call({ method: 'PATCH', path: '/users/abc', body: { email: 1 } })).status).toBe(401)
    expect((await call({ method: 'GET', path: '/users?limit=0' })).status).toBe(401)
  })

  test('sends dates as ISO strings, which Eden reads back as Date, the type the contract declares', async () => {
    const { call, cookie } = await signedIn()
    const json = (await call({ method: 'GET', path: '/users/1', cookie })).body as { createdAt: unknown }
    expect(json.createdAt).toBeString()
    expect(new Date(json.createdAt as string).toISOString()).toBe(json.createdAt as string)
    const api = treaty(createApiApp(deps(), { webOrigin: TEST_WEB_URL }), { headers: { cookie } })
    expect((await api.users({ id: 1 }).get()).data?.createdAt).toBeInstanceOf(Date)
  })

  test('answers only the public fields', async () => {
    const { call, cookie } = await signedIn()
    const { body } = await call({ method: 'GET', path: '/users/1', cookie })
    expect(Object.keys(body as object).sort()).toEqual(Object.keys(userResponse.shape).sort())
  })
})

describe('GET /health', () => {
  test('is ok', async () => {
    const api = treaty(createApiApp(deps(), { webOrigin: TEST_WEB_URL }))
    expect((await api.health.get()).data).toEqual({ status: 'ok' })
  })
})
