import { afterAll, beforeAll, describe, expect, expectTypeOf, test } from 'bun:test'
import { eq } from 'drizzle-orm'
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core'
import { createAuth, type AuthOptions } from '../src'
import * as schema from '@tc96/database/schemas'
import { accounts, members, organizations, sessions, users } from '@tc96/database/schemas'
import { createTestDb, type TestDb } from '@tc96/database/testing'

// Better Auth on the test database of @tc96/database, built from its real migrations (drizzle/): the adapter's schema check runs on the first query, so a table
// that drifts from what Better Auth writes fails here.

const options = {
  schema,
  secret: 'test-secret-at-least-32-characters-long',
  baseURL: 'http://localhost:3000',
} satisfies AuthOptions

// `db` takes the PGlite client of the tests and the consumer's `PgDatabase<PgQueryResultHKT, Schema>` alike.
expectTypeOf<TestDb>().toExtend<Parameters<typeof createAuth>[0]>()
expectTypeOf<PgDatabase<PgQueryResultHKT, typeof schema>>().toExtend<Parameters<typeof createAuth>[0]>()

const ada = { name: 'Ada Lovelace', email: 'ada@example.com', password: 'correct horse battery' }

// PGlite boots and migrates in memory, and every sign-up or sign-in hashes with scrypt: under a loaded machine that
// passes Bun's default 5 s, so the setup and the test that builds its own database get a longer timeout.
const SLOW = 30_000

// One database for the suite, with Ada signed up in the setup, so no test depends on another one running first.
let db: TestDb
let auth: ReturnType<typeof createAuth>
beforeAll(async () => {
  db = await createTestDb()
  auth = createAuth(db, options)
  await auth.api.signUpEmail({ body: ada })
}, SLOW)
afterAll(() => db.$client.close())

const signIn = async () => {
  const res = await auth.api.signInEmail({ body: { email: ada.email, password: ada.password }, asResponse: true })
  const cookie = res.headers.get('set-cookie')
  if (!cookie) throw new Error('setup: no session cookie')
  return new Headers({ cookie })
}

describe('createAuth', () => {
  test(
    'signs up into users, with the password hash in accounts and an integer id',
    async () => {
      // A database of its own, so the first user is id 1 whatever the order of the tests.
      const own = await createTestDb()
      try {
        const { user } = await createAuth(own, options).api.signUpEmail({ body: ada })
        expect(user).toMatchObject({ id: '1', name: ada.name, email: ada.email, emailVerified: false })

        const [row] = await own.select().from(users).where(eq(users.email, ada.email))
        expect(row?.id).toBe(1)
        const [account] = await own.select().from(accounts).where(eq(accounts.userId, 1))
        expect(account).toMatchObject({ providerId: 'credential', accountId: '1' })
        expect(account?.password).toBeString()
        expect(account?.password).not.toBe(ada.password)
      } finally {
        await own.$client.close()
      }
    },
    SLOW,
  )

  test('signs in with a session row, and reads the session back from its cookie', async () => {
    const res = await auth.api.signInEmail({ body: { email: ada.email, password: ada.password }, asResponse: true })
    expect(res.status).toBe(200)
    const cookie = res.headers.get('set-cookie')
    if (!cookie) throw new Error('setup: no session cookie')
    expect(cookie).toContain('HttpOnly')

    const session = await auth.api.getSession({ headers: new Headers({ cookie }) })
    expect(session?.user).toMatchObject({ id: '1', email: ada.email })
    expect(await db.$count(sessions, eq(sessions.userId, 1))).toBeGreaterThan(0)
  })

  test('refuses a wrong password and answers no session without a cookie', async () => {
    const res = await auth.api.signInEmail({ body: { email: ada.email, password: 'wrong password' }, asResponse: true })
    expect(res.status).toBe(401)
    expect(await auth.api.getSession({ headers: new Headers() })).toBeNull()
  })

  test('creates an organization with its owner and activates it on the session, as integer ids', async () => {
    const headers = await signIn()

    const created = await auth.api.createOrganization({ body: { name: 'Lovelace Ltd', slug: 'lovelace' }, headers })
    const [org] = await db.select().from(organizations).where(eq(organizations.slug, 'lovelace'))
    expect(org?.id).toBeNumber()
    expect(org?.id).toBe(Number(created?.id))
    const [member] = await db
      .select()
      .from(members)
      .where(eq(members.organizationId, org?.id ?? 0))
    expect(member).toMatchObject({ userId: 1, role: 'owner' })

    await auth.api.setActiveOrganization({ body: { organizationId: created?.id ?? '' }, headers })
    const session = await auth.api.getSession({ headers })
    // Typed string, but Better Auth returns the raw integer: the reason callers always go through `Number()`.
    expect(session?.session.activeOrganizationId).toBeNumber()
    expect(Number(session?.session.activeOrganizationId)).toBe(org?.id ?? 0)
    expect(await db.$count(sessions, eq(sessions.activeOrganizationId, org?.id ?? 0))).toBe(1)
  })
})

describe('options.organization', () => {
  test('reaches the organization plugin as it is', async () => {
    const withAdmin = createAuth(db, { ...options, organization: { creatorRole: 'admin' } })
    const headers = await signIn()

    const created = await withAdmin.api.createOrganization({ body: { name: 'Babbage Ltd', slug: 'babbage' }, headers })
    const [member] = await db
      .select()
      .from(members)
      .where(eq(members.organizationId, Number(created?.id)))
    expect(member).toMatchObject({ userId: 1, role: 'admin' })
  })
})

describe('the session cookie', () => {
  const signInCookie = async (cookieOptions: { baseURL: string; cookieDomain?: string }) => {
    const res = await createAuth(db, { ...options, ...cookieOptions }).api.signInEmail({
      body: { email: ada.email, password: ada.password },
      asResponse: true,
    })
    const cookie = res.headers.getSetCookie().find((value) => value.includes('better-auth.session_token='))
    if (!cookie) throw new Error('setup: no session cookie')
    return cookie
  }

  test('stays on the host, without Secure, on an http origin without a cookie domain', async () => {
    const cookie = await signInCookie({ baseURL: 'http://localhost:3001' })
    expect(cookie).toStartWith('better-auth.session_token=')
    expect(cookie).not.toContain('Domain=')
    expect(cookie).not.toContain('Secure')
  })

  test('is shared by the subdomains, Secure, on an https origin with a cookie domain', async () => {
    const cookie = await signInCookie({ baseURL: 'https://api.example.localhost', cookieDomain: 'example.localhost' })
    expect(cookie).toStartWith('__Secure-better-auth.session_token=')
    expect(cookie).toContain('Domain=example.localhost')
    // The flag itself: the name `__Secure-…` already contains the word.
    expect(cookie).toMatch(/;\s*Secure(;|$)/)
    expect(cookie).toContain('HttpOnly')
    expect(cookie).toContain('SameSite=Lax')
  })
})
