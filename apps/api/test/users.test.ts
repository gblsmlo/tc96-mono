import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'bun:test'
import { treaty } from '@elysia/eden'
import { userResponse } from '@tc96/users'
import { DEFAULT_ROLE } from '@tc96/auth-schemas/access'
import { members, sessions, users } from '@tc96/database/schemas'
import { eq, sql } from 'drizzle-orm'
import { createApiApp } from '../src/app'
import { createTestDb } from '@tc96/database/testing'
import {
  createOrganization,
  createTestAuth,
  operator,
  signedInCookie,
  signInCookie,
  testAllowedOrigins,
} from './test-auth'

// The whole api in-process: the app on PGlite, migrated by @tc96/database, called through Eden with
// no network and no port. The same client type the admin uses.
//
// Every users route asks for a `user` permission (AUTHZ-01) and acts on the members of the active organization: each
// test runs signed in as `operator`, the users row 1 (signed up in beforeEach), owner of the organization it creates
// there, active in its session. The users a test creates start at id 2.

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

const app = () => createApiApp({ db, allowedOrigins: testAllowedOrigins, auth: createTestAuth(db) })
const api = () => treaty(app(), { headers: { cookie } })
const raw = (path: string, init: RequestInit = {}) =>
  app().handle(new Request(`http://localhost${path}`, { ...init, headers: { ...init.headers, cookie } }))
const ada = { name: 'Ada Lovelace', email: 'ada@example.com' }
const page = { query: { limit: 20, offset: 0 } }
const forbidden = (reason: string, detail: string) => ({
  type: 'about:blank',
  title: 'Forbidden',
  status: 403,
  reason,
  detail,
})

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
  test('reads and changes a member; DELETE removes the membership, not the user, and then answers 404', async () => {
    await api().users.post(ada)
    expect((await api().users({ id: 2 }).get()).data).toMatchObject(ada)
    expect((await api().users({ id: 2 }).patch({ name: 'Ada King' })).data).toMatchObject({ name: 'Ada King' })
    expect((await api().users({ id: 2 }).patch({})).status).toBe(422)
    expect((await api().users({ id: 2 }).delete()).status).toBe(204)
    expect((await api().users({ id: 2 }).get()).status).toBe(404)
    expect((await api().users({ id: 2 }).delete()).status).toBe(404)
    // The identity stays: the users row, with the name it was given.
    expect(await db.select({ id: users.id, name: users.name }).from(users).where(eq(users.id, 2))).toEqual([
      { id: 2, name: 'Ada King' },
    ])
  })

  test('POST makes the new user a member of the active organization with the default role', async () => {
    await api().users.post(ada)
    expect(
      await db
        .select({ organizationId: members.organizationId, role: members.role })
        .from(members)
        .where(eq(members.userId, 2)),
    ).toEqual([{ organizationId: Number(organizationId), role: DEFAULT_ROLE }])
  })
})

describe('AUTHZ-01: the role in the active organization decides who manages users', () => {
  // Pinned on purpose (usersModule's doc comment): owner and admin manage the members, member does not, so access
  // cannot widen or narrow by accident. It replaces the provisional rule of #69, "any session manages users".
  const other = { name: 'Ada Lovelace', email: 'ada@example.com', password: 'x'.repeat(12) }

  // Ada (row 2) signs up, joins the operator's organization with `role`, and signs in again: a new session, with that
  // organization active.
  const signedInAs = async (role: 'admin' | 'member') => {
    const auth = createTestAuth(db)
    const { user } = await auth.api.signUpEmail({ body: other })
    await auth.api.addMember({ body: { userId: user.id, role, organizationId } })
    return treaty(app(), { headers: { cookie: await signInCookie(app(), other) } })
  }

  test('an admin lists, changes and removes another member of its organization', async () => {
    const asAdmin = await signedInAs('admin')
    await api().users.post({ name: 'Linus', email: 'linus@example.com' })

    expect((await asAdmin.users.get(page)).data?.total).toBe(3)
    const patched = await asAdmin.users({ id: 3 }).patch({ name: 'Linus T.' })
    expect(patched.status).toBe(200)
    expect(patched.data).toMatchObject({ id: 3, name: 'Linus T.' })
    expect((await asAdmin.users({ id: 3 }).delete()).status).toBe(204)
    expect((await asAdmin.users.get(page)).data?.total).toBe(2)
    expect((await api().users({ id: 1 }).get()).data).toMatchObject({ id: 1, email: operator.email })
  })

  test("a member gets 403 Problem Details on every users route, even on another member's id, and nothing changes", async () => {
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
      ['create', 'list', 'read', 'update', 'delete'].map((action) =>
        forbidden('missing-permission', `Missing permission user:${action}`),
      ),
    )
    const { data } = await api().users.get(page)
    expect(data?.items.map(({ id, name }) => ({ id, name }))).toEqual([
      { id: 1, name: operator.name },
      { id: 2, name: other.name },
    ])
  })

  test('a user with no organization gets 403; once it creates one, it owns it and lists only its members', async () => {
    const fresh = await signedInCookie(app(), other)
    const asFresh = treaty(app(), { headers: { cookie: fresh } })
    const before = await asFresh.users.get(page)
    expect(before.status).toBe(403)
    expect(before.error?.value).toEqual(forbidden('no-organization', 'No active organization'))

    await createOrganization(app(), fresh, 'ada-ltd')
    const after = await asFresh.users.get(page)
    expect(after.status).toBe(200)
    expect(after.data).toMatchObject({ total: 1, items: [expect.objectContaining({ email: other.email })] })
  })

  test('the last owner cannot be removed, and nobody removes themselves', async () => {
    // An admin may not remove an owner at all (403, the owner rule below), and the owner may not remove itself (409):
    // together they keep the last owner. `removeMember`'s own 'last-owner' (409 here) is the guard behind them, for a
    // role changed concurrently; packages/core/users/test/rules.test.ts and
    // packages/infra/database/test/stores/users.test.ts pin it.
    const asAdmin = await signedInAs('admin')
    const lastOwner = await asAdmin.users({ id: 1 }).delete()
    expect(lastOwner.status).toBe(403)
    expect(lastOwner.error?.value).toMatchObject({ reason: 'missing-permission', status: 403 })

    for (const [client, id] of [
      [asAdmin, 2],
      [api(), 1],
    ] as const) {
      const self = await client.users({ id }).delete()
      expect(self.status).toBe(409)
      expect(self.error?.value).toMatchObject({ title: 'Cannot remove yourself', status: 409 })
    }
    expect((await api().users.get(page)).data?.total).toBe(2)
  })
})

describe('AUTHZ-01: another organization is out of reach', () => {
  // Vera signs up and creates organization B, of which she is the only member. The operator owns its own organization.
  const vera = { name: 'Vera Rubin', email: 'vera@example.com', password: 'x'.repeat(12) }
  const signUpVera = async () => {
    const veraCookie = await signedInCookie(app(), vera)
    await createOrganization(app(), veraCookie, 'org-b')
    return { id: 2, cookie: veraCookie }
  }

  test('a user of another organization is 404 on read, update and delete, and absent from the list and the total', async () => {
    const { id } = await signUpVera()
    expect((await api().users({ id }).get()).status).toBe(404)
    expect((await api().users({ id }).patch({ name: 'Mallory' })).status).toBe(404)
    expect((await api().users({ id }).delete()).status).toBe(404)
    expect((await api().users.get(page)).data).toMatchObject({ total: 1, items: [expect.objectContaining({ id: 1 })] })
    // Vera is as she was, and still the owner of B.
    expect(await db.select({ name: users.name }).from(users).where(eq(users.id, id))).toEqual([{ name: vera.name }])
    expect(await db.$count(members, eq(members.userId, id))).toBe(1)
  })

  test('the probe of the review: a visitor who signs up and creates an organization cannot reach anyone else', async () => {
    // The hole before the scope: Mallory listed Vera (200), renamed her (200) and deleted her (204).
    const { id } = await signUpVera()
    const mallory = { name: 'Mallory', email: 'mallory@example.com', password: 'x'.repeat(12) }
    const malloryCookie = await signedInCookie(app(), mallory)
    await createOrganization(app(), malloryCookie, 'org-a')
    const asMallory = treaty(app(), { headers: { cookie: malloryCookie } })

    const listed = await asMallory.users.get(page)
    expect(listed.status).toBe(200)
    expect(listed.data?.items.map(({ email }) => email)).toEqual([mallory.email])
    expect(listed.data?.total).toBe(1)
    expect((await asMallory.users({ id }).patch({ name: 'Pwned' })).status).toBe(404)
    expect((await asMallory.users({ id }).delete()).status).toBe(404)

    // Vera still signs in, under her own name, as the owner of B, and lists herself.
    const asVera = treaty(app(), { headers: { cookie: await signInCookie(app(), vera) } })
    expect((await asVera.users.get(page)).data?.items.map(({ name }) => name)).toEqual([vera.name])
  })

  test('POST with the email of a user of another organization answers 409, and adds nobody', async () => {
    await signUpVera()
    expect((await api().users.post({ name: 'Copy', email: vera.email })).status).toBe(409)
    expect((await api().users.get(page)).data?.total).toBe(1)
  })
})

describe('AUTHZ-01: the permission check and the scope name the same organization', () => {
  // The re-review's probe (F1): Mallory owns her own organization and is a plain member of the operator's. The
  // permission check and the scope must read one organization: if the active one flips between the macro's session
  // read and Better Auth's own read inside `hasPermission`, the role checked (owner of hers) and the scope of the
  // handler (the operator's, where she manages nothing) would differ.
  const mallory = { name: 'Mallory', email: 'mallory@example.com', password: 'x'.repeat(12) }

  const setUp = async () => {
    const malloryCookie = await signedInCookie(app(), mallory)
    const ownId = await createOrganization(app(), malloryCookie, 'mallory-ltd')
    const auth = createTestAuth(db)
    await auth.api.addMember({ body: { userId: '2', role: 'member', organizationId } })
    await api().users.post({ name: 'Victor', email: 'victor@example.com' })
    const cookieOfMallory = await signInCookie(app(), mallory)
    // Her session points at the operator's organization, where she is a plain member.
    await db
      .update(sessions)
      .set({ activeOrganizationId: Number(organizationId) })
      .where(eq(sessions.userId, 2))
    // Right after the macro reads the session, the active organization flips to hers, where she is the owner: what a
    // concurrent `POST /api/auth/organization/set-active` does.
    const flipping = {
      ...auth,
      handler: auth.handler,
      api: {
        ...auth.api,
        getSession: async (...args: Parameters<typeof auth.api.getSession>) => {
          const session = await auth.api.getSession(...args)
          await db
            .update(sessions)
            .set({ activeOrganizationId: Number(ownId) })
            .where(eq(sessions.userId, 2))
          return session
        },
      },
    } as unknown as typeof auth
    const asMallory = treaty(createApiApp({ db, allowedOrigins: testAllowedOrigins, auth: flipping }), {
      headers: { cookie: cookieOfMallory },
    })
    const repin = () =>
      db
        .update(sessions)
        .set({ activeOrganizationId: Number(organizationId) })
        .where(eq(sessions.userId, 2))
    return { asMallory, repin }
  }

  test('a member whose active organization flips mid-request still gets 403, and nothing changes', async () => {
    const { asMallory, repin } = await setUp()

    const listed = await asMallory.users.get(page)
    expect(listed.status).toBe(403)
    expect(listed.error?.value).toEqual(forbidden('missing-permission', 'Missing permission user:list'))

    await repin()
    const removed = await asMallory.users({ id: 3 }).delete()
    expect(removed.status).toBe(403)
    expect(await db.$count(members, eq(members.userId, 3))).toBe(1)
  })
})

describe('AUTHZ-01: owners are protected from admins, as Better Auth does', () => {
  // Better Auth's own remove-member refuses to remove an owner unless the actor is an owner; the users routes follow
  // the same rule for DELETE and PATCH.
  const other = { name: 'Ada Lovelace', email: 'ada@example.com', password: 'x'.repeat(12) }
  const coOwner = { name: 'Olga', email: 'olga@example.com', password: 'x'.repeat(12) }

  const signUpAs = async (account: typeof other, role: 'admin' | 'owner') => {
    const auth = createTestAuth(db)
    const { user } = await auth.api.signUpEmail({ body: account })
    await auth.api.addMember({ body: { userId: user.id, role, organizationId } })
    return { id: Number(user.id), client: treaty(app(), { headers: { cookie: await signInCookie(app(), account) } }) }
  }

  test('an admin gets 403 removing or changing an owner; an owner does both', async () => {
    const admin = await signUpAs(other, 'admin')
    const owner2 = await signUpAs(coOwner, 'owner')

    const removed = await admin.client.users({ id: owner2.id }).delete()
    expect(removed.status).toBe(403)
    expect(removed.error?.value).toMatchObject({ status: 403, reason: 'missing-permission' })
    const patched = await admin.client.users({ id: 1 }).patch({ name: 'Renamed' })
    expect(patched.status).toBe(403)
    expect(patched.error?.value).toMatchObject({ status: 403, reason: 'missing-permission' })
    expect((await api().users({ id: 1 }).get()).data).toMatchObject({ name: operator.name })

    // An admin still manages a plain member and another admin, and an owner manages an owner.
    expect((await admin.client.users({ id: owner2.id }).get()).status).toBe(200)
    expect((await api().users({ id: owner2.id }).patch({ name: 'Olga O.' })).status).toBe(200)
    expect((await api().users({ id: owner2.id }).delete()).status).toBe(204)
  })
})

describe('AUTHZ-01 L3b: PATCH never changes the email', () => {
  // The row is one identity shared by every organization of the user. Vera owns organization B and is a plain member
  // of the operator's organization; Ada is an admin there. Were the email patchable, Ada would point Vera's email at an
  // address she controls, ask for a password reset, and own B. Only the person changes their own email, through Better
  // Auth's verified `changeEmail` (the owner's option for L3b, decided on 2026-11-15: email leaves PATCH).
  const vera = { name: 'Vera Rubin', email: 'vera@example.com', password: 'x'.repeat(12) }
  const ada = { name: 'Ada Lovelace', email: 'ada@example.com', password: 'x'.repeat(12) }

  const setUp = async () => {
    const auth = createTestAuth(db)
    const veraCookie = await signedInCookie(app(), vera)
    await createOrganization(app(), veraCookie, 'org-b')
    const veraId = 2
    await auth.api.addMember({ body: { userId: String(veraId), role: 'member', organizationId } })
    const { user } = await auth.api.signUpEmail({ body: ada })
    await auth.api.addMember({ body: { userId: user.id, role: 'admin', organizationId } })
    const adaCookie = await signInCookie(app(), ada)
    const patchAsAda = (body: object) =>
      app().handle(
        new Request(`http://localhost/users/${veraId}`, {
          method: 'PATCH',
          headers: { 'content-type': 'application/json', cookie: adaCookie },
          body: JSON.stringify(body),
        }),
      )
    return { veraId, patchAsAda }
  }
  const rowOf = async (id: number) =>
    (await db.select({ name: users.name, email: users.email }).from(users).where(eq(users.id, id)))[0]

  test('an admin who sends the email of the owner of another organization gets 422, and the row stays', async () => {
    const { veraId, patchAsAda } = await setUp()
    for (const body of [{ email: 'mallory@example.com' }, { name: 'Vera R.', email: 'mallory@example.com' }]) {
      const res = await patchAsAda(body)
      expect(res.status).toBe(422)
      expect(res.headers.get('content-type')).toStartWith('application/problem+json')
    }
    expect(await rowOf(veraId)).toEqual({ name: vera.name, email: vera.email })
    // Vera still signs in with her own email, as the owner of B.
    const asVera = treaty(app(), { headers: { cookie: await signInCookie(app(), vera) } })
    expect((await asVera.users.get(page)).data?.items.map(({ email }) => email)).toEqual([vera.email])
  })

  test('the name still changes, scoped to the organization and under the owner rule (gap L3b, still open)', async () => {
    const { veraId, patchAsAda } = await setUp()
    const res = await patchAsAda({ name: 'Vera R.' })
    expect(res.status).toBe(200)
    expect(await res.json()).toMatchObject({ id: veraId, name: 'Vera R.', email: vera.email })
    expect(await rowOf(veraId)).toEqual({ name: 'Vera R.', email: vera.email })
  })

  test('even the operator, owner of the organization, cannot change the email of a member', async () => {
    await api().users.post({ name: 'Linus', email: 'linus@example.com' })
    const res = await raw('/users/2', {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'other@example.com' }),
    })
    expect(res.status).toBe(422)
    expect(await rowOf(2)).toEqual({ name: 'Linus', email: 'linus@example.com' })
  })
})

describe('AUTHZ-01: a removed member keeps its cookie, not its access', () => {
  test('every users route answers 403 missing-permission on the stale session, and /me stays 200', async () => {
    const other = { name: 'Ada Lovelace', email: 'ada@example.com', password: 'x'.repeat(12) }
    const auth = createTestAuth(db)
    const { user } = await auth.api.signUpEmail({ body: other })
    await auth.api.addMember({ body: { userId: user.id, role: 'admin', organizationId } })
    const stale = await signInCookie(app(), other)
    const asStale = treaty(app(), { headers: { cookie: stale } })
    expect((await asStale.users.get(page)).status).toBe(200)

    expect((await api().users({ id: 2 }).delete()).status).toBe(204)
    const answers = [
      await asStale.users.post({ name: 'Mallory', email: 'mallory@example.com' }),
      await asStale.users.get(page),
      await asStale.users({ id: 1 }).get(),
      await asStale.users({ id: 1 }).patch({ name: 'Mallory' }),
      await asStale.users({ id: 1 }).delete(),
    ]
    expect(answers.map(({ status }) => status)).toEqual([403, 403, 403, 403, 403])
    for (const { error } of answers) expect(error?.value).toMatchObject({ reason: 'missing-permission' })
    expect((await asStale.me.get()).status).toBe(200)
    // Nothing changed: no user was created, and the operator kept its name.
    expect(await db.$count(users)).toBe(2)
    expect((await api().users({ id: 1 }).get()).data).toMatchObject({ name: operator.name })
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
