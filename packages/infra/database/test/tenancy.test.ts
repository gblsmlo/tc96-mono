import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { and, eq, sql } from 'drizzle-orm'
import { index, integer, pgPolicy, pgTable, text } from 'drizzle-orm/pg-core'
import { generateDrizzleJson, generateMigration } from 'drizzle-kit/api'
import { drizzle } from 'drizzle-orm/pglite'
import { withOrganization } from '../src'
import * as schema from '../src/schemas'
import { organizations } from '../src/schemas'
import { APP_ROLE, tenantTable } from '../src/schemas/tenancy'
import { createTestDb, findTenantIsolationViolations } from '../src/testing'

const drizzleDir = `${import.meta.dir}/../drizzle`

// A table that is not tenant-owned must be listed here with the reason. Never a business table.
const notTenantOwned = {
  users: 'identity: one user belongs to many organizations',
  sessions: 'Better Auth: read before any organization is active',
  accounts: 'Better Auth credentials, per user',
  verifications: 'Better Auth tokens, per email',
  sign_in_attempts: 'failed sign-ins per email, counted before any user or organization is known: no tenant data',
  organizations: 'the tenant itself',
  members:
    'Better Auth lists the organizations of a user across tenants; the stores filter it by organizationId (test/stores/organization-filter.test.ts)',
  invitations:
    'Better Auth reads an invitation before the invitee is a member; the stores filter it by organizationId (test/stores/organization-filter.test.ts)',
  teams:
    "a workspace, read by Better Auth's adapter across the organizations of a user; the plugin looks a team up with its organization and checks the caller is a member (docs/architecture/decisions/0015-workspaces-as-teams-and-platform-admin.md)",
  team_members:
    "the members of a workspace, read by Better Auth's adapter only through a team of the caller's organization; no store of the template touches it (docs/architecture/decisions/0015-workspaces-as-teams-and-platform-admin.md)",
} satisfies Record<string, string>

const id = () => integer().primaryKey().generatedAlwaysAsIdentity()

const probe = tenantTable('tenancy_probe', { id: id(), label: text().notNull() })

const badNoOrganization = pgTable('bad_no_organization', { id: id() })
const badNoPolicy = pgTable(
  'bad_no_policy',
  {
    id: id(),
    organizationId: integer()
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
  },
  (table) => [index('bad_no_policy_organization_id_idx').on(table.organizationId)],
)
const badNoForce = tenantTable('bad_no_force', { id: id() })

// A table shaped like a tenantTable whose one policy is written by hand, `using` and `withCheck` verbatim.
const withPolicy = (name: string, using: string, withCheck = using) =>
  pgTable(
    name,
    {
      id: id(),
      organizationId: integer()
        .notNull()
        .references(() => organizations.id, { onDelete: 'cascade' }),
    },
    (table) => [
      index(`${name}_organization_id_idx`).on(table.organizationId),
      pgPolicy(`${name}_isolation`, { for: 'all', using: sql.raw(using), withCheck: sql.raw(withCheck) }),
    ],
  )
const tenantPredicate = `"organization_id" = nullif(current_setting('app.organization_id', true), '')::integer`
const otherSpelling = withPolicy(
  'other_spelling',
  `( organization_id = NULLIF( CURRENT_SETTING('app.organization_id'::text, TRUE), ''::text )::int4 )`,
)
const badPredicate = withPolicy(
  'bad_predicate',
  `"organization_id" = nullif(current_setting('app.user_id', true), '')::integer`,
)
const badWithCheck = withPolicy('bad_with_check', tenantPredicate, 'true')
const badOpenPolicy = tenantTable('bad_open_policy', { id: id() }, () => [
  pgPolicy('bad_open_policy_open', { for: 'all', using: sql`true` }),
])

// The DDL drizzle-kit would write for `extra` on top of the last migration's snapshot, as the drift test does.
async function ddlFor(extra: Record<string, unknown>) {
  const journal: { entries: { idx: number }[] } = await Bun.file(`${drizzleDir}/meta/_journal.json`).json()
  const last = journal.entries.at(-1)
  if (!last) throw new Error('setup: no migration in the journal')
  const snapshot = await Bun.file(`${drizzleDir}/meta/${String(last.idx).padStart(4, '0')}_snapshot.json`).json()
  const next = generateDrizzleJson({ ...schema, ...extra }, snapshot.id, undefined, 'snake_case')
  return generateMigration(snapshot, next)
}

async function apply(db: Awaited<ReturnType<typeof createTestDb>>, statements: string[]) {
  for (const statement of statements) await db.execute(sql.raw(statement))
}

const forceRls = (name: string) => `ALTER TABLE "${name}" FORCE ROW LEVEL SECURITY`

function postgresCode(error: unknown): string | undefined {
  for (let cause = error; cause; cause = (cause as { cause?: unknown }).cause) {
    const code = (cause as { code?: unknown }).code
    if (typeof code === 'string') return code
  }
}

async function rejection(run: () => Promise<unknown>) {
  try {
    await run()
  } catch (error) {
    return error
  }
  throw new Error('expected the statement to be rejected')
}

describe('the tenant isolation pattern over the schema', () => {
  let db: Awaited<ReturnType<typeof createTestDb>>
  beforeAll(async () => {
    db = await createTestDb()
  })
  afterAll(() => db.$client.close())

  test('every table of the schema is either tenant-owned and isolated, or allowlisted with a reason', async () => {
    expect(await findTenantIsolationViolations(db, schema, { notTenantOwned })).toEqual([])
  })

  // The server's own print of the predicate is what keeps the check from breaking when a Postgres version prints casts
  // or parentheses otherwise; a fixed text would agree with this server and still pass every other test here.
  test('compares each policy with the predicate as this server prints it, not with a fixed text', async () => {
    const queries: string[] = []
    const logged = drizzle({
      client: db.$client,
      schema,
      casing: 'snake_case',
      logger: { logQuery: (query) => queries.push(query) },
    })
    expect(await findTenantIsolationViolations(logged, schema, { notTenantOwned })).toEqual([])
    const reference = queries.filter((query) => /^create policy \w+ on \w+ using \(organization_id = /.test(query))
    expect(reference).toHaveLength(1)
    expect(queries.some((query) => query.includes('pg_get_expr(polqual, polrelid)'))).toBe(true)
  })

  test('reports an allowlist entry that is not a table, and one without a reason', async () => {
    const violations = await findTenantIsolationViolations(db, schema, {
      notTenantOwned: { ...notTenantOwned, gone: 'was dropped', users: ' ' },
    })
    expect(violations.sort()).toEqual([
      'gone: in the allowlist but not a table of the schema',
      'users: in the allowlist without a reason',
    ])
  })
})

describe('the isolation check on tables that break the pattern', () => {
  let db: Awaited<ReturnType<typeof createTestDb>>
  let violations: string[]
  beforeAll(async () => {
    db = await createTestDb()
    const extra = {
      probe,
      badNoOrganization,
      badNoPolicy,
      badNoForce,
      badOpenPolicy,
      otherSpelling,
      badPredicate,
      badWithCheck,
    }
    await apply(db, await ddlFor(extra))
    await apply(
      db,
      ['tenancy_probe', 'bad_open_policy', 'other_spelling', 'bad_predicate', 'bad_with_check'].map(forceRls),
    )
    await db.execute(sql`create table raw_only (id integer)`)
    violations = await findTenantIsolationViolations(db, { ...schema, ...extra }, { notTenantOwned })
  })
  afterAll(() => db.$client.close())

  const of = (table: string) => violations.filter((violation) => violation.startsWith(`${table}:`))

  test('accepts a table declared with tenantTable and forced by its migration', () => {
    expect(of('tenancy_probe')).toEqual([])
  })

  test('fails a table without organizationId', () => {
    expect(of('bad_no_organization')).toContain('bad_no_organization: no organization_id column')
  })

  test('fails a table without an RLS policy', () => {
    expect(of('bad_no_policy')).toEqual([
      'bad_no_policy: row level security is not enabled',
      'bad_no_policy: row level security is not forced (add a custom migration with FORCE ROW LEVEL SECURITY)',
      'bad_no_policy: expected exactly one permissive policy, found 0',
    ])
  })

  test('fails a table whose RLS is enabled but not forced', () => {
    expect(of('bad_no_force')).toEqual([
      'bad_no_force: row level security is not forced (add a custom migration with FORCE ROW LEVEL SECURITY)',
    ])
  })

  test('fails a table with a second permissive policy, which would open it by OR', () => {
    expect(of('bad_open_policy')).toContain('bad_open_policy: expected exactly one permissive policy, found 2')
  })

  test('accepts the tenant predicate written with other case, spacing, parentheses and casts', () => {
    expect(of('other_spelling')).toEqual([])
  })

  test('fails a policy whose predicate reads another setting', () => {
    expect(of('bad_predicate')).toEqual([
      'bad_predicate: policy bad_predicate_isolation is not the organization_id = app.organization_id predicate for ALL',
    ])
  })

  test('fails a policy whose WITH CHECK is not the tenant predicate', () => {
    expect(of('bad_with_check')).toEqual([
      'bad_with_check: policy bad_with_check_isolation is not the organization_id = app.organization_id predicate for ALL',
    ])
  })

  test('fails a table that exists only in the database', () => {
    expect(violations).toContain('raw_only: exists in the database but not in the schema')
  })
})

describe('cross-organization access on a tenantTable, as the application role', () => {
  let db: Awaited<ReturnType<typeof createTestDb>>
  let orgA: number
  let orgB: number
  let rowB: number
  beforeAll(async () => {
    db = await createTestDb()
    await apply(db, await ddlFor({ probe }))
    await apply(db, [forceRls('tenancy_probe')])
    ;[{ id: orgA = 0 } = { id: 0 }, { id: orgB = 0 } = { id: 0 }] = await db
      .insert(organizations)
      .values([
        { name: 'A', slug: 'a' },
        { name: 'B', slug: 'b' },
      ])
      .returning({ id: organizations.id })
    await db.execute(sql.raw(`set role ${APP_ROLE}`))
    await withOrganization(db, orgA, (tx) => tx.insert(probe).values({ label: 'a1', organizationId: orgA }))
    const [row] = await withOrganization(db, orgB, (tx) =>
      tx.insert(probe).values({ label: 'b1', organizationId: orgB }).returning({ id: probe.id }),
    )
    rowB = row?.id ?? 0
  })
  afterAll(() => db.$client.close())

  const labels = (organizationId: number) =>
    withOrganization(db, organizationId, async (tx) => (await tx.select().from(probe)).map((row) => row.label))

  test('runs as a role that RLS applies to', async () => {
    const [row] = (
      await db.execute<{ current_user: string; rolsuper: boolean }>(
        sql`select current_user, (select rolsuper from pg_roles where rolname = current_user) as rolsuper`,
      )
    ).rows
    expect(row).toEqual({ current_user: APP_ROLE, rolsuper: false })
  })

  test('reads of another organization come back empty, with the predicate', async () => {
    const rows = await withOrganization(db, orgA, (tx) => tx.select().from(probe).where(eq(probe.organizationId, orgB)))
    expect(rows).toEqual([])
  })

  test('reads without the predicate see only the own organization', async () => {
    expect(await labels(orgA)).toEqual(['a1'])
    expect(await labels(orgB)).toEqual(['b1'])
  })

  test('update and delete of a row of another organization touch nothing, with and without the predicate', async () => {
    await withOrganization(db, orgA, async (tx) => {
      const byId = eq(probe.id, rowB)
      const withPredicate = and(byId, eq(probe.organizationId, orgB))
      expect(await tx.update(probe).set({ label: 'x' }).where(byId).returning()).toEqual([])
      expect(await tx.update(probe).set({ label: 'x' }).where(withPredicate).returning()).toEqual([])
      expect(await tx.delete(probe).where(byId).returning()).toEqual([])
      expect(await tx.delete(probe).where(withPredicate).returning()).toEqual([])
    })
    expect(await labels(orgB)).toEqual(['b1'])
  })

  test('an insert into another organization is rejected by the policy', async () => {
    const error = await rejection(() =>
      withOrganization(db, orgA, (tx) => tx.insert(probe).values({ label: 'evil', organizationId: orgB })),
    )
    expect(postgresCode(error)).toBe('42501')
    expect(await labels(orgB)).toEqual(['b1'])
  })

  test('moving an own row to another organization is rejected by the policy', async () => {
    const error = await rejection(() =>
      withOrganization(db, orgA, (tx) => tx.update(probe).set({ organizationId: orgB }).where(eq(probe.label, 'a1'))),
    )
    expect(postgresCode(error)).toBe('42501')
    expect(await labels(orgA)).toEqual(['a1'])
  })

  test('outside withOrganization nothing is visible and nothing can be written', async () => {
    expect(await db.select().from(probe)).toEqual([])
    const error = await rejection(() => db.insert(probe).values({ label: 'loose', organizationId: orgA }))
    expect(postgresCode(error)).toBe('42501')
  })

  test('the setting does not outlive the transaction', async () => {
    await labels(orgA)
    expect(await db.select().from(probe)).toEqual([])
  })

  test('the empty results above are not empty for lack of data: the owner sees both rows', async () => {
    await db.execute(sql.raw('reset role'))
    try {
      expect((await db.select().from(probe)).map((row) => row.label).sort()).toEqual(['a1', 'b1'])
    } finally {
      await db.execute(sql.raw(`set role ${APP_ROLE}`))
    }
  })

  test('nested in the same organization it runs in the outer transaction without setting it again', async () => {
    const seen = await withOrganization(db, orgA, (outer) =>
      withOrganization(outer, orgA, async (inner) => (await inner.select().from(probe)).map((row) => row.label)),
    )
    expect(seen).toEqual(['a1'])
  })

  test('nested in another organization it throws, and the outer scope keeps its own', async () => {
    let afterNested: string[] = []
    const error = await rejection(() =>
      withOrganization(db, orgA, async (outer) => {
        try {
          await withOrganization(outer, orgB, async (inner) => inner.select().from(probe))
        } catch (nested) {
          afterNested = (await outer.select().from(probe)).map((row) => row.label)
          throw nested
        }
      }),
    )
    expect(String(error)).toContain(`withOrganization(${orgB}) nested inside the scope of organization ${orgA}`)
    expect(afterNested).toEqual(['a1'])
    expect(await labels(orgB)).toEqual(['b1'])
  })

  test('withOrganization refuses an organization id that is not a positive integer', async () => {
    for (const bad of [0, -1, 1.5, Number.NaN]) {
      await expect(withOrganization(db, bad, async () => 1)).rejects.toThrow(TypeError)
    }
  })
})
