import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { accounts, members, organizations, sessions, users } from '@tc96/database/schemas'
import { createTestDb } from '@tc96/database/testing'
import { eq } from 'drizzle-orm'
import { createAuth } from '../src'

// Better Auth on the migrated schema: the adapter's schema check runs on the first query, so a table
// that drifts from what Better Auth writes fails here.

let db: Awaited<ReturnType<typeof createTestDb>>
let auth: ReturnType<typeof createAuth>
beforeAll(async () => {
  db = await createTestDb()
  auth = createAuth(db, { secret: 'test-secret-at-least-32-characters-long', baseURL: 'http://localhost:3000' })
})
afterAll(() => db.$client.close())

const ada = { name: 'Ada Lovelace', email: 'ada@example.com', password: 'correct horse battery' }

describe('createAuth', () => {
  test('signs up into users, with the password hash in accounts and an integer id', async () => {
    const { user } = await auth.api.signUpEmail({ body: ada })
    expect(user).toMatchObject({ id: '1', name: ada.name, email: ada.email, emailVerified: false })

    const [row] = await db.select().from(users).where(eq(users.email, ada.email))
    expect(row?.id).toBe(1)
    const [account] = await db.select().from(accounts).where(eq(accounts.userId, 1))
    expect(account).toMatchObject({ providerId: 'credential', accountId: '1' })
    expect(account?.password).not.toBe(ada.password)
  })

  test('signs in with a session row, and reads the session back from its cookie', async () => {
    const res = await auth.api.signInEmail({ body: { email: ada.email, password: ada.password }, asResponse: true })
    expect(res.status).toBe(200)
    const cookie = res.headers.get('set-cookie')
    if (!cookie) throw new Error('setup: no session cookie')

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
    const res = await auth.api.signInEmail({ body: { email: ada.email, password: ada.password }, asResponse: true })
    const cookie = res.headers.get('set-cookie')
    if (!cookie) throw new Error('setup: no session cookie')
    const headers = new Headers({ cookie })

    const created = await auth.api.createOrganization({ body: { name: 'Lovelace Ltd', slug: 'lovelace' }, headers })
    const [org] = await db.select().from(organizations).where(eq(organizations.slug, 'lovelace'))
    expect(org?.id).toBe(Number(created?.id))
    const [member] = await db
      .select()
      .from(members)
      .where(eq(members.organizationId, org?.id ?? 0))
    expect(member).toMatchObject({ userId: 1, role: 'owner' })

    await auth.api.setActiveOrganization({ body: { organizationId: created?.id ?? '' }, headers })
    const session = await auth.api.getSession({ headers })
    expect(Number(session?.session.activeOrganizationId)).toBe(org?.id ?? 0)
    expect(await db.$count(sessions, eq(sessions.activeOrganizationId, org?.id ?? 0))).toBe(1)
  })
})
