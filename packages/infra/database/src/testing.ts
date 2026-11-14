import { PGlite } from '@electric-sql/pglite'
import { getTableName, is, sql } from 'drizzle-orm'
import { PgTable } from 'drizzle-orm/pg-core'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate } from 'drizzle-orm/pglite/migrator'
import * as schema from './schemas'
import { APP_ROLE, ORGANIZATION_SETTING } from './schemas/tenancy'

type CreateTestDbOptions = {
  /** Runs the session as this role after the migrations. PGlite is a superuser by default, and a superuser ignores RLS. */
  role?: typeof APP_ROLE
}

// PGlite built from the migrations, so a test runs the same SQL the deploy runs.
export async function createTestDb({ role }: CreateTestDbOptions = {}) {
  const db = drizzle({ client: new PGlite(), schema, casing: 'snake_case' })
  await migrate(db, { migrationsFolder: `${import.meta.dir}/../drizzle` })
  if (role) await db.execute(sql.raw(`set role ${role}`))
  return db
}

export type TestDb = Awaited<ReturnType<typeof createTestDb>>

const POLICY_PREDICATE = `(organization_id = (NULLIF(current_setting('${ORGANIZATION_SETTING}'::text, true), ''::text))::integer)`

type Row = Record<string, unknown>

async function rows<T extends Row>(db: TestDb, query: ReturnType<typeof sql>): Promise<T[]> {
  const result = await db.execute(query)
  return result.rows as T[]
}

/**
 * Every way a table of `schema` falls short of the tenant isolation pattern, one message each; `[]`
 * means the pattern holds. Each table is tenant-owned unless `notTenantOwned` lists it with the
 * reason it is not. Run it on a db built from the migrations, as the superuser: it reads the catalog.
 */
export async function findTenantIsolationViolations(
  db: TestDb,
  tables: Record<string, unknown>,
  { notTenantOwned }: { notTenantOwned: Record<string, string> },
): Promise<string[]> {
  const violations: string[] = []
  const declared = Object.values(tables)
    .filter((value): value is PgTable => is(value, PgTable))
    .map((table) => getTableName(table))
  const inDatabase = (
    await rows<{ name: string }>(
      db,
      sql`select relname as name from pg_class where relnamespace = 'public'::regnamespace and relkind in ('r', 'p')`,
    )
  ).map((row) => row.name)

  for (const name of inDatabase.filter((name) => !declared.includes(name))) {
    violations.push(`${name}: exists in the database but not in the schema`)
  }
  for (const name of declared.filter((name) => !inDatabase.includes(name))) {
    violations.push(`${name}: declared in the schema but missing from the database`)
  }
  for (const [name, reason] of Object.entries(notTenantOwned)) {
    if (!declared.includes(name)) violations.push(`${name}: in the allowlist but not a table of the schema`)
    if (!reason.trim()) violations.push(`${name}: in the allowlist without a reason`)
  }

  for (const name of declared.filter((name) => inDatabase.includes(name) && !(name in notTenantOwned))) {
    const table = `public.${name}`
    const [column] = await rows<{ type: string; notnull: boolean }>(
      db,
      sql`select format_type(atttypid, atttypmod) as type, attnotnull as notnull from pg_attribute
        where attrelid = ${table}::regclass and attname = 'organization_id' and not attisdropped`,
    )
    if (!column) violations.push(`${name}: no organization_id column`)
    else if (column.type !== 'integer' || !column.notnull) {
      violations.push(
        `${name}: organization_id must be integer not null, found ${column.type}${column.notnull ? '' : ' null'}`,
      )
    }

    if (column) {
      const [fk] = await rows(
        db,
        sql`select 1 from pg_constraint c join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
          where c.conrelid = ${table}::regclass and c.contype = 'f' and a.attname = 'organization_id'
            and array_length(c.conkey, 1) = 1 and c.confrelid = 'public.organizations'::regclass and c.confdeltype = 'c'`,
      )
      if (!fk) violations.push(`${name}: organization_id has no foreign key to organizations with on delete cascade`)

      const [index] = await rows(
        db,
        sql`select 1 from pg_index i join pg_attribute a on a.attrelid = i.indrelid and a.attnum = i.indkey[0]
          where i.indrelid = ${table}::regclass and a.attname = 'organization_id'`,
      )
      if (!index) violations.push(`${name}: no index starting at organization_id`)
    }

    const [flags] = await rows<{ enabled: boolean; forced: boolean }>(
      db,
      sql`select relrowsecurity as enabled, relforcerowsecurity as forced from pg_class where oid = ${table}::regclass`,
    )
    if (!flags?.enabled) violations.push(`${name}: row level security is not enabled`)
    if (!flags?.forced)
      violations.push(
        `${name}: row level security is not forced (add a custom migration with FORCE ROW LEVEL SECURITY)`,
      )

    const policies = await rows<{
      policyname: string
      permissive: string
      cmd: string
      qual: string | null
      with_check: string | null
    }>(
      db,
      sql`select policyname, permissive, cmd, qual, with_check from pg_policies where schemaname = 'public' and tablename = ${name}`,
    )
    const permissive = policies.filter((policy) => policy.permissive === 'PERMISSIVE')
    if (permissive.length !== 1) {
      violations.push(`${name}: expected exactly one permissive policy, found ${permissive.length}`)
    }
    for (const policy of permissive) {
      if (policy.cmd !== 'ALL' || policy.qual !== POLICY_PREDICATE || policy.with_check !== POLICY_PREDICATE) {
        violations.push(
          `${name}: policy ${policy.policyname} is not the organization_id = ${ORGANIZATION_SETTING} predicate for ALL`,
        )
      }
    }

    const [grant] = await rows<{ ok: boolean }>(
      db,
      sql`select has_table_privilege(${APP_ROLE}, ${table}, 'SELECT, INSERT, UPDATE, DELETE') as ok`,
    )
    if (!grant?.ok) violations.push(`${name}: ${APP_ROLE} lacks SELECT, INSERT, UPDATE or DELETE`)
  }

  return violations
}
