import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import type { UsersGateway, UsersTransaction } from '@tc96/users'
import { sql } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/pglite'
import * as schema from '../../src/schemas'
import { members, organizations, users } from '../../src/schemas'
import { createUserStore } from '../../src/stores'
import { createTestDb, type TestDb } from '../../src/testing'

// `members` and `invitations` stay outside row level security (Better Auth reads them before an organization is
// active), so the organization filter written in the store is their only isolation. This test runs every method of
// every store that touches them, captures the SQL, and fails when a statement on them stops binding the caller's
// organization.

const OUTSIDE_RLS = ['members', 'invitations'] as const
const storesDir = `${import.meta.dir}/../../src/stores`
// The stores this test runs; a store that starts touching `members` or `invitations` must join it.
const COVERED_STORES = ['users.ts']

type Captured = { query: string; params: unknown[] }

let db: TestDb
let captured: Captured[]
let store: UsersGateway
let organizationId: number
let otherOrganizationId: number
let userId: number

beforeAll(async () => {
  db = await createTestDb()
  // Far from the user ids, so a parameter equal to `organizationId` is the organization and not a user by chance.
  await db.execute(sql`select setval(pg_get_serial_sequence('organizations', 'id'), 9000)`)
  const [org, other] = await db
    .insert(organizations)
    .values([
      { name: 'Scoped', slug: 'scoped' },
      { name: 'Other', slug: 'other' },
    ])
    .returning({ id: organizations.id })
  organizationId = org?.id ?? 0
  otherOrganizationId = other?.id ?? 0
  const [user] = await db.insert(users).values({ name: 'Ada', email: 'ada@example.com' }).returning({ id: users.id })
  userId = user?.id ?? 0
  await db.insert(members).values({ userId, organizationId, role: 'owner' })

  captured = []
  const logged = drizzle({
    client: db.$client,
    schema,
    casing: 'snake_case',
    logger: { logQuery: (query, params) => captured.push({ query, params }) },
  })
  store = createUserStore(logged)
})
afterAll(() => db.$client.close())

// Every method of the port, called with `organizationId`. `satisfies` fails the typecheck when the port gains a
// method this test does not run.
const gatewayCalls = {
  transaction: () => store.transaction(async () => undefined),
  listMembers: () => store.listMembers({ organizationId, limit: 10, offset: 0 }),
  findMember: () => store.findMember({ organizationId, id: userId }),
  findSessionUser: () => store.findSessionUser(userId),
} satisfies Record<keyof UsersGateway, () => Promise<unknown>>

const transactionCalls = {
  insertUser: (tx) => tx.insertUser({ name: 'Grace', email: 'grace@example.com' }),
  insertMembership: async (tx) => {
    const created = await tx.insertUser({ name: 'Linus', email: 'linus@example.com' })
    if (!created) throw new Error('setup: insertUser')
    await tx.insertMembership({ userId: created.id, organizationId, role: 'member' })
  },
  lockMemberships: (tx) => tx.lockMemberships(organizationId),
  renameMember: (tx) => tx.renameMember({ organizationId, id: userId, name: 'Ada King' }),
  deleteMembership: (tx) => tx.deleteMembership({ organizationId, userId: -1 }),
} satisfies Record<keyof UsersTransaction, (tx: UsersTransaction) => Promise<unknown>>

const lockSome = (tx: UsersTransaction) => tx.lockMemberships(organizationId, [userId])

const touchesOutsideRls = (query: string) => OUTSIDE_RLS.some((table) => query.includes(`"${table}"`))

/**
 * Why a statement on `members` or `invitations` does not bind `organizationId`, or `undefined` when it does: a read,
 * update or delete compares `"<table>"."organization_id"` with a parameter holding it, an insert writes it.
 */
function missingFilter({ query, params }: Captured): string | undefined {
  for (const table of OUTSIDE_RLS) {
    if (!query.includes(`"${table}"`)) continue
    if (query.startsWith(`insert into "${table}"`)) {
      if (!/"organization_id"/.test(query)) return `${table}: insert without organization_id`
      if (!params.includes(organizationId)) return `${table}: insert without the organization ${organizationId}`
      continue
    }
    const filters = [...query.matchAll(new RegExp(`"${table}"\\."organization_id" = \\$(\\d+)`, 'g'))]
    if (filters.length === 0) return `${table}: no "${table}"."organization_id" = $n filter`
    if (!filters.every((match) => params[Number(match[1]) - 1] === organizationId))
      return `${table}: the organization_id filter is not bound to ${organizationId}`
    const scans = query.match(new RegExp(`(from|update|join) "${table}"`, 'g')) ?? []
    if (filters.length < scans.length) return `${table}: ${scans.length} scans, ${filters.length} filtered`
  }
}

describe('statements on members and invitations, the tables outside row level security', () => {
  test('every store that touches them is run by this test', async () => {
    const touching: string[] = []
    for await (const file of new Bun.Glob('*.ts').scan(storesDir)) {
      const source = await Bun.file(`${storesDir}/${file}`).text()
      if (/\b(members|invitations)\b/.test(source.replace(/\/\/.*|\/\*[\s\S]*?\*\//g, ''))) touching.push(file)
    }
    expect(touching.sort()).toEqual(COVERED_STORES)
  })

  test('every statement the users store sends on them binds the organization of the call', async () => {
    captured.length = 0
    for (const call of Object.values(gatewayCalls)) await call()
    await store.transaction(async (tx) => {
      for (const call of Object.values(transactionCalls)) await call(tx)
      await lockSome(tx)
    })
    const onOutsideRls = captured.filter(({ query }) => touchesOutsideRls(query))
    expect(onOutsideRls.length).toBeGreaterThanOrEqual(7)
    expect(onOutsideRls.map(missingFilter).filter(Boolean)).toEqual([])
  })

  test('the check itself fails a statement without the filter, or bound to another organization', () => {
    const select = 'select "user_id" from "members" where "members"."user_id" = $1'
    expect(missingFilter({ query: select, params: [userId] })).toBe(
      'members: no "members"."organization_id" = $n filter',
    )
    const other = 'delete from "members" where ("members"."user_id" = $1 and "members"."organization_id" = $2)'
    expect(missingFilter({ query: other, params: [userId, otherOrganizationId] })).toBe(
      `members: the organization_id filter is not bound to ${organizationId}`,
    )
    const half = `select 1 from "members" join "members" "m2" on true where "members"."organization_id" = $1`
    expect(missingFilter({ query: half, params: [organizationId] })).toBe('members: 2 scans, 1 filtered')
  })
})
