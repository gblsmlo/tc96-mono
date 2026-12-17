import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { eq, getTableName, is } from 'drizzle-orm'
import { toSnakeCase } from 'drizzle-orm/casing'
import { getTableConfig, PgTable } from 'drizzle-orm/pg-core'
import * as schema from '../src/schemas'
import {
  accounts,
  invitations,
  members,
  organizations,
  sessions,
  teamMembers,
  teams,
  users,
  verifications,
} from '../src/schemas'
import { createTestDb, type TestDb } from '../src/testing'

// What the drizzle snapshot cannot see, and what the 21 tests of the former authSchema factory guarded (phase 2 review
// of TPL-01): `$onUpdate` lives only in the client, the column lists pin what Better Auth reads and writes (the OAuth
// columns of accounts and invitations are not exercised at runtime), and the cascades are checked on the migrated SQL.

const tables = (Object.values(schema) as unknown[]).filter((value): value is PgTable => is(value, PgTable))
const columnsOf = (table: PgTable) => getTableConfig(table).columns.map((column) => toSnakeCase(column.name))

describe('updated_at', () => {
  test('every table with an updated_at column refreshes it on update, in the client', () => {
    const withUpdatedAt = tables.filter((table) => columnsOf(table).includes('updated_at'))
    expect(withUpdatedAt.map((table) => getTableName(table)).sort()).toEqual([
      'accounts',
      'sessions',
      'tasks',
      'teams',
      'users',
      'verifications',
    ])
    for (const table of withUpdatedAt) {
      const updatedAt = getTableConfig(table).columns.find((column) => toSnakeCase(column.name) === 'updated_at')
      expect({ table: getTableName(table), onUpdate: typeof updatedAt?.onUpdateFn }).toEqual({
        table: getTableName(table),
        onUpdate: 'function',
      })
      expect(updatedAt?.onUpdateFn?.()).toBeInstanceOf(Date)
    }
  })
})

describe('the columns of the eight auth tables', () => {
  test('are pinned: a new or dropped column fails here until someone decides', () => {
    expect({
      organizations: columnsOf(organizations),
      sessions: columnsOf(sessions),
      accounts: columnsOf(accounts),
      verifications: columnsOf(verifications),
      members: columnsOf(members),
      invitations: columnsOf(invitations),
      teams: columnsOf(teams),
      teamMembers: columnsOf(teamMembers),
    }).toEqual({
      organizations: ['id', 'name', 'slug', 'logo', 'metadata', 'created_at'],
      sessions: [
        'id',
        'token',
        'expires_at',
        'ip_address',
        'user_agent',
        'user_id',
        'active_organization_id',
        'active_team_id',
        'impersonated_by',
        'created_at',
        'updated_at',
      ],
      accounts: [
        'id',
        'account_id',
        'provider_id',
        'user_id',
        'access_token',
        'refresh_token',
        'id_token',
        'access_token_expires_at',
        'refresh_token_expires_at',
        'scope',
        'password',
        'created_at',
        'updated_at',
      ],
      verifications: ['id', 'identifier', 'value', 'expires_at', 'created_at', 'updated_at'],
      members: ['id', 'organization_id', 'user_id', 'role', 'created_at'],
      invitations: [
        'id',
        'organization_id',
        'email',
        'role',
        'status',
        'expires_at',
        'inviter_id',
        'team_id',
        'created_at',
      ],
      teams: ['id', 'name', 'organization_id', 'member_count', 'created_at', 'updated_at'],
      teamMembers: ['id', 'team_id', 'user_id', 'membership_key', 'created_at'],
    })
  })
})

describe('the cascades of the migrated database', () => {
  let db: TestDb

  beforeEach(async () => {
    db = await createTestDb()
  })

  afterEach(async () => {
    await db.$client.close()
  })

  const inAnHour = () => new Date(Date.now() + 60 * 60 * 1000)

  const seed = async () => {
    const [user] = await db.insert(users).values({ name: 'Ana', email: 'ana@example.com' }).returning()
    const [organization] = await db.insert(organizations).values({ name: 'Acme', slug: 'acme' }).returning()
    if (!user || !organization) throw new Error('setup: insert returned no row')
    return { user, organization }
  }

  test('deleting a user deletes its sessions, accounts and memberships', async () => {
    const { user, organization } = await seed()
    await db.insert(sessions).values({ token: 't1', expiresAt: inAnHour(), userId: user.id })
    await db.insert(accounts).values({ accountId: String(user.id), providerId: 'credential', userId: user.id })
    await db.insert(members).values({ organizationId: organization.id, userId: user.id })

    await db.delete(users).where(eq(users.id, user.id))

    expect([await db.$count(sessions), await db.$count(accounts), await db.$count(members)]).toEqual([0, 0, 0])
  })

  test('deleting an organization sets active_organization_id to null and keeps the session', async () => {
    const { user, organization } = await seed()
    await db
      .insert(sessions)
      .values({ token: 't1', expiresAt: inAnHour(), userId: user.id, activeOrganizationId: organization.id })

    await db.delete(organizations).where(eq(organizations.id, organization.id))

    expect(await db.select({ active: sessions.activeOrganizationId }).from(sessions)).toEqual([{ active: null }])
  })

  test('deleting an organization deletes its members and invitations, and keeps the users', async () => {
    const { user, organization } = await seed()
    await db.insert(members).values({ organizationId: organization.id, userId: user.id })
    await db
      .insert(invitations)
      .values({ organizationId: organization.id, email: 'bia@example.com', expiresAt: inAnHour(), inviterId: user.id })

    await db.delete(organizations).where(eq(organizations.id, organization.id))

    expect([await db.$count(members), await db.$count(invitations), await db.$count(users)]).toEqual([0, 0, 1])
  })

  test('invitations.inviter_id points at users: deleting the inviter deletes the invitations it sent', async () => {
    const { user, organization } = await seed()
    const [other] = await db.insert(users).values({ name: 'Bia', email: 'bia@example.com' }).returning()
    if (!other) throw new Error('setup: insert returned no row')
    const invite = (inviterId: number, email: string) =>
      db.insert(invitations).values({ organizationId: organization.id, email, expiresAt: inAnHour(), inviterId })
    await invite(user.id, 'caio@example.com')
    await invite(other.id, 'duda@example.com')

    await db.delete(users).where(eq(users.id, user.id))

    expect(await db.select({ email: invitations.email, inviterId: invitations.inviterId }).from(invitations)).toEqual([
      { email: 'duda@example.com', inviterId: other.id },
    ])
  })

  test('an invitation needs an existing inviter (the foreign key of inviter_id)', async () => {
    const { organization } = await seed()
    // The builder is a thenable, not a Promise: await it and read the PostgreSQL code drizzle wraps in `cause`.
    const error: unknown = await db
      .insert(invitations)
      .values({ organizationId: organization.id, email: 'eva@example.com', expiresAt: inAnHour(), inviterId: 999 })
      .then(
        () => undefined,
        (reason: unknown) => reason,
      )
    expect((error as { cause?: { code?: string } } | undefined)?.cause?.code).toBe('23503')
    expect(await db.$count(invitations)).toBe(0)
  })
})
