import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { eq, sql } from 'drizzle-orm'
import { createFixtureDb, type FixtureDb } from '../fixture-db'
import { accounts, invitations, members, organizations, sessions, users } from '../schema'

let db: FixtureDb

beforeEach(async () => {
  db = await createFixtureDb()
})

afterEach(async () => {
  await db.$client.close()
})

const inAnHour = () => new Date(Date.now() + 60 * 60 * 1000)

describe('the fixture database', () => {
  test('builds the users table and the six auth tables from the fixture migrations', async () => {
    const result = await db.execute<{ name: string }>(
      sql`select relname as name from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' order by relname`,
    )
    expect(result.rows.map((row) => row.name)).toEqual([
      'accounts',
      'invitations',
      'members',
      'organizations',
      'sessions',
      'users',
      'verifications',
    ])
  })

  test('deleting a user cascades to its sessions, accounts, memberships and invitations', async () => {
    const [user] = await db.insert(users).values({ name: 'Ana', email: 'ana@example.com' }).returning()
    const [organization] = await db.insert(organizations).values({ name: 'Acme', slug: 'acme' }).returning()
    if (!user || !organization) throw new Error('setup: insert returned no row')

    await db.insert(sessions).values({ token: 't1', expiresAt: inAnHour(), userId: user.id })
    await db.insert(accounts).values({ accountId: String(user.id), providerId: 'credential', userId: user.id })
    await db.insert(members).values({ organizationId: organization.id, userId: user.id })
    await db
      .insert(invitations)
      .values({ organizationId: organization.id, email: 'bia@example.com', expiresAt: inAnHour(), inviterId: user.id })

    await db.delete(users).where(eq(users.id, user.id))

    expect(await db.$count(sessions)).toBe(0)
    expect(await db.$count(accounts)).toBe(0)
    expect(await db.$count(members)).toBe(0)
    expect(await db.$count(invitations)).toBe(0)
  })

  test('deleting an organization clears the active organization of a session and keeps the session', async () => {
    const [user] = await db.insert(users).values({ name: 'Ana', email: 'ana@example.com' }).returning()
    const [organization] = await db.insert(organizations).values({ name: 'Acme', slug: 'acme' }).returning()
    if (!user || !organization) throw new Error('setup: insert returned no row')
    await db
      .insert(sessions)
      .values({ token: 't1', expiresAt: inAnHour(), userId: user.id, activeOrganizationId: organization.id })
    await db.insert(members).values({ organizationId: organization.id, userId: user.id })

    await db.delete(organizations).where(eq(organizations.id, organization.id))

    expect(await db.select({ active: sessions.activeOrganizationId }).from(sessions)).toEqual([{ active: null }])
    expect(await db.$count(members)).toBe(0)
  })

  test('applies the defaults of the consumer', async () => {
    const [user] = await db.insert(users).values({ name: 'Ana', email: 'ana@example.com' }).returning()
    const [organization] = await db.insert(organizations).values({ name: 'Acme', slug: 'acme' }).returning()
    if (!user || !organization) throw new Error('setup: insert returned no row')

    const [member] = await db.insert(members).values({ organizationId: organization.id, userId: user.id }).returning()
    const [invitation] = await db
      .insert(invitations)
      .values({ organizationId: organization.id, email: 'bia@example.com', expiresAt: inAnHour(), inviterId: user.id })
      .returning()

    expect(user.emailVerified).toBe(false)
    expect(member?.role).toBe('member')
    expect(invitation?.status).toBe('pending')
  })
})
