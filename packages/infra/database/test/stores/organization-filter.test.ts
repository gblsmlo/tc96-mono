import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import type { UsersGateway, UsersTransaction } from '@tc96/users'
import { asc, eq, sql } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/pglite'
import * as schema from '../../src/schemas'
import { members, organizations, users } from '../../src/schemas'
import { createMembershipStore, createUserStore } from '../../src/stores'
import { createTestDb, type TestDb } from '../../src/testing'

// `members` and `invitations` stay outside row level security (Better Auth reads them before an organization is
// active), so the organization filter written in the store is their only isolation. Two proofs, since either alone
// can be fooled: the SQL each method sends binds the caller's organization in a plain conjunction, and each method,
// run against two organizations that share a user, reads and changes only the caller's.

const OUTSIDE_RLS = ['members', 'invitations'] as const
const storesDir = `${import.meta.dir}/../../src/stores`
// The stores this test runs; a store that starts touching `members` or `invitations` must join it. `auth.ts` runs
// through the users store, which takes its membership methods and its organization filter.
const COVERED_STORES = ['auth.ts']

type Captured = { query: string; params: unknown[] }

const mentions = (query: string, table: string) => new RegExp(`(^|[^\\w$])"?${table}"?([^\\w$]|$)`, 'i').test(query)
const touchesOutsideRls = (query: string) => OUTSIDE_RLS.some((table) => mentions(query, table))

/**
 * Why a statement on `members` or `invitations` does not restrict itself to `organizationId`, or `undefined` when it
 * does: an insert writes it; any other statement compares `<table>.organization_id` with a parameter holding it, once
 * per scan of the table, and has no `or` that could widen the match.
 */
function missingFilter({ query, params }: Captured, organizationId: number): string | undefined {
  for (const table of OUTSIDE_RLS) {
    if (!mentions(query, table)) continue
    if (new RegExp(`^insert into "?${table}"?`, 'i').test(query)) {
      if (!/"?organization_id"?/.test(query)) return `${table}: insert without organization_id`
      if (!params.includes(organizationId)) return `${table}: insert without the organization ${organizationId}`
      continue
    }
    if (/\bor\b/i.test(query)) return `${table}: an or can widen the organization filter`
    const filters = [...query.matchAll(new RegExp(`"?${table}"?\\."?organization_id"? = \\$(\\d+)`, 'gi'))]
    if (filters.length === 0) return `${table}: no ${table}.organization_id = $n filter`
    if (!filters.every((match) => params[Number(match[1]) - 1] === organizationId))
      return `${table}: the organization_id filter is not bound to ${organizationId}`
    const scans = query.match(new RegExp(`(from|update|join) "?${table}"?([^\\w$]|$)`, 'gi')) ?? []
    if (filters.length < scans.length) return `${table}: ${scans.length} scans, ${filters.length} filtered`
  }
}

describe('stores that touch members and invitations', () => {
  test('are all run by this test, in any folder under src/stores', async () => {
    const touching: string[] = []
    for await (const file of new Bun.Glob('**/*.ts').scan(storesDir)) {
      const source = await Bun.file(`${storesDir}/${file}`).text()
      if (/\b(members|invitations)\b/.test(source.replace(/\/\/.*|\/\*[\s\S]*?\*\//g, ''))) touching.push(file)
    }
    expect(touching.sort()).toEqual(COVERED_STORES)
  })

  test("only a table's owner imports it (ARCH-06, ARCH-07): the other stores get it through a port", async () => {
    const importers = async (tables: string) => {
      const imports = new RegExp(`import\\s*\\{[^}]*\\b(${tables})\\b[^}]*\\}\\s*from\\s*'[^']*schemas`)
      const found: string[] = []
      for await (const file of new Bun.Glob('**/*.ts').scan(storesDir)) {
        if (imports.test(await Bun.file(`${storesDir}/${file}`).text())) found.push(file)
      }
      return found
    }
    expect(await importers('members|invitations|organizations')).toEqual(['auth.ts'])
    expect(await importers('users')).toEqual(['users.ts'])
  })
})

describe('the SQL the users store sends on members and invitations', () => {
  let db: TestDb
  let captured: Captured[]
  let store: UsersGateway
  let organizationId: number
  let userId: number

  beforeAll(async () => {
    db = await createTestDb()
    // Far from the user ids, so a parameter equal to `organizationId` is the organization and not a user by chance.
    await db.execute(sql`select setval(pg_get_serial_sequence('organizations', 'id'), 9000)`)
    const [org] = await db
      .insert(organizations)
      .values({ name: 'Scoped', slug: 'scoped' })
      .returning({ id: organizations.id })
    organizationId = org?.id ?? 0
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
    store = createUserStore(logged, createMembershipStore)
  })
  afterAll(() => db.$client.close())

  test('binds the organization of the call in every statement, for every method of the port', async () => {
    // `satisfies` fails the typecheck when the port gains a method this test does not run.
    const gatewayCalls = {
      transaction: () => store.transaction(async () => undefined),
      listMembers: () => store.listMembers({ organizationId, limit: 10, offset: 0 }),
      findMember: () => store.findMember({ organizationId, id: userId }),
      findSessionUser: () => store.findSessionUser(userId),
      findNames: () => store.findNames([userId]),
    } satisfies Record<keyof UsersGateway, () => Promise<unknown>>
    const transactionCalls = {
      insertUser: (tx) => tx.insertUser({ name: 'Grace', email: 'grace@example.com' }),
      insertMembership: async (tx) => {
        const created = await tx.insertUser({ name: 'Linus', email: 'linus@example.com' })
        if (!created) throw new Error('setup: insertUser')
        await tx.insertMembership({ userId: created.id, organizationId, role: 'member' })
      },
      lockMemberships: async (tx) => {
        await tx.lockMemberships(organizationId)
        await tx.lockMemberships(organizationId, [userId])
      },
      renameMember: (tx) => tx.renameMember({ organizationId, id: userId, name: 'Ada King' }),
      deleteMembership: (tx) => tx.deleteMembership({ organizationId, userId: -1 }),
    } satisfies Record<keyof UsersTransaction, (tx: UsersTransaction) => Promise<unknown>>

    captured.length = 0
    for (const call of Object.values(gatewayCalls)) await call()
    await store.transaction(async (tx) => {
      for (const call of Object.values(transactionCalls)) await call(tx)
    })
    const onOutsideRls = captured.filter(({ query }) => touchesOutsideRls(query))
    expect(onOutsideRls.length).toBeGreaterThanOrEqual(8)
    expect(onOutsideRls.map((statement) => missingFilter(statement, organizationId)).filter(Boolean)).toEqual([])
  })

  test('the check fails a statement that does not restrict itself to the organization', () => {
    const check = (query: string, params: unknown[]) => missingFilter({ query, params }, organizationId)
    expect(check('select "user_id" from "members" where "members"."user_id" = $1', [userId])).toBe(
      'members: no members.organization_id = $n filter',
    )
    expect(check('delete from members where user_id = $1', [userId])).toBe(
      'members: no members.organization_id = $n filter',
    )
    expect(
      check('delete from "members" where ("members"."user_id" = $1 and "members"."organization_id" = $2)', [userId, 1]),
    ).toBe(`members: the organization_id filter is not bound to ${organizationId}`)
    expect(
      check('delete from "members" where ("members"."user_id" = $1 or "members"."organization_id" = $2)', [
        userId,
        organizationId,
      ]),
    ).toBe('members: an or can widen the organization filter')
    expect(
      check('delete from "members" where ("members"."user_id" = $1 and ("members"."organization_id" = $2 or true))', [
        userId,
        organizationId,
      ]),
    ).toBe('members: an or can widen the organization filter')
    expect(
      check('select 1 from "members" join "members" "m2" on true where "members"."organization_id" = $1', [
        organizationId,
      ]),
    ).toBe('members: 2 scans, 1 filtered')
  })
})

describe('each method of the users store, against two organizations that share a user', () => {
  let db: TestDb
  let store: UsersGateway
  let scoped: number
  let other: number
  let shared: number
  let outsider: number
  let insider: number

  const membershipsOf = async (organizationId: number) =>
    (
      await db
        .select({ userId: members.userId, role: members.role })
        .from(members)
        .where(eq(members.organizationId, organizationId))
        .orderBy(asc(members.userId))
    ).map((row) => `${row.userId}:${row.role}`)
  let otherBefore: string[]

  beforeAll(async () => {
    db = await createTestDb()
    store = createUserStore(db, createMembershipStore)
    const [a, b] = await db
      .insert(organizations)
      .values([
        { name: 'Scoped', slug: 'scoped' },
        { name: 'Other', slug: 'other' },
      ])
      .returning({ id: organizations.id })
    scoped = a?.id ?? 0
    other = b?.id ?? 0
    const ids = await db
      .insert(users)
      .values([
        { name: 'Shared', email: 'shared@example.com' },
        { name: 'Outsider', email: 'outsider@example.com' },
        { name: 'Insider', email: 'insider@example.com' },
      ])
      .returning({ id: users.id })
    ;[shared, outsider, insider] = ids.map((row) => row.id) as [number, number, number]
    await db.insert(members).values([
      { userId: shared, organizationId: scoped, role: 'member' },
      { userId: insider, organizationId: scoped, role: 'owner' },
      { userId: shared, organizationId: other, role: 'owner' },
      { userId: outsider, organizationId: other, role: 'member' },
    ])
    otherBefore = await membershipsOf(other)
  })
  afterAll(() => db.$client.close())

  test('listMembers lists only the members of the organization, and counts only them', async () => {
    const { items, total } = await store.listMembers({ organizationId: scoped, limit: 10, offset: 0 })
    expect(items.map((user) => user.id).sort()).toEqual([shared, insider].sort())
    expect(total).toBe(2)
  })

  test('findMember does not find a member of another organization', async () => {
    expect(await store.findMember({ organizationId: scoped, id: outsider })).toBeUndefined()
    expect((await store.findMember({ organizationId: scoped, id: insider }))?.id).toBe(insider)
  })

  test('lockMemberships reads only the memberships of the organization', async () => {
    await store.transaction(async (tx) => {
      expect((await tx.lockMemberships(scoped)).map((row) => row.userId).sort()).toEqual([shared, insider].sort())
      expect(await tx.lockMemberships(scoped, [outsider])).toEqual([])
      expect(await tx.lockMemberships(scoped, [shared])).toEqual([{ userId: shared, role: 'member' }])
    })
  })

  test('renameMember does not rename a member of another organization', async () => {
    await store.transaction(async (tx) => {
      expect(await tx.renameMember({ organizationId: scoped, id: outsider, name: 'Renamed' })).toBeUndefined()
    })
    const [row] = await db.select({ name: users.name }).from(users).where(eq(users.id, outsider))
    expect(row?.name).toBe('Outsider')
  })

  test('deleteMembership removes only the membership in the organization', async () => {
    await store.transaction(async (tx) => {
      await tx.deleteMembership({ organizationId: scoped, userId: outsider })
      await tx.deleteMembership({ organizationId: scoped, userId: shared })
    })
    expect(await membershipsOf(scoped)).toEqual([`${insider}:owner`])
    expect(await membershipsOf(other)).toEqual(otherBefore)
  })

  test('insertMembership writes the membership in the organization of the call', async () => {
    await store.transaction(async (tx) =>
      tx.insertMembership({ userId: outsider, organizationId: scoped, role: 'member' }),
    )
    expect(await membershipsOf(scoped)).toContain(`${outsider}:member`)
    expect(await membershipsOf(other)).toEqual(otherBefore)
  })
})
