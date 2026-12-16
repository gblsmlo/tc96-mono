import { type SQL, sql } from 'drizzle-orm'
import type { Database } from './clients/postgres'

type RoleRow = { role: string; superuser: boolean; bypassrls: boolean; is_current: boolean }
type OwnedRow = { table_name: string; owner: string }

async function rows<T>(db: Database, query: SQL): Promise<T[]> {
  const result = await db.execute(query)
  // Bun SQL returns the rows as an array, PGlite wraps them in `{ rows }`.
  return (Array.isArray(result) ? result : (result as { rows: unknown[] }).rows) as T[]
}

/**
 * Every reason row level security would not hold for the role this connection runs as, one message each; `[]` when it
 * holds. Row level security does not apply to a superuser, to a role with `BYPASSRLS`, or to the owner of a table,
 * who can also turn it off. A role the connection can `SET ROLE` to counts as the role itself. Tenant tables are the
 * tables of the `public` schema with row level security enabled.
 */
export async function findRowLevelSecurityBypasses(db: Database): Promise<string[]> {
  const roles = await rows<RoleRow>(
    db,
    sql`select rolname as role, rolsuper as superuser, rolbypassrls as bypassrls, rolname = current_user as is_current
      from pg_roles where pg_has_role(current_user, oid, 'MEMBER') order by rolname`,
  )
  const current = roles.find((row) => row.is_current)
  // A superuser is a member of every role: listing them all would bury the one reason that matters.
  if (current?.superuser) return [`${current.role} is a superuser`]

  const reach = (row: { role: string; is_current: boolean }) =>
    row.is_current ? row.role : `${current?.role} can SET ROLE to ${row.role}, which`
  const violations: string[] = []
  for (const row of roles) {
    if (row.superuser) violations.push(`${reach(row)} is a superuser`)
    else if (row.bypassrls) violations.push(`${reach(row)} has BYPASSRLS`)
  }

  const owned = await rows<OwnedRow>(
    db,
    sql`select relname as table_name, pg_get_userbyid(relowner) as owner from pg_class
      where relnamespace = 'public'::regnamespace and relkind in ('r', 'p') and relrowsecurity
        and pg_has_role(current_user, relowner, 'MEMBER')
      order by relname`,
  )
  const byOwner = new Map<string, string[]>()
  for (const row of owned) byOwner.set(row.owner, [...(byOwner.get(row.owner) ?? []), row.table_name])
  for (const [owner, tables] of byOwner) {
    const subject = owner === current?.role ? owner : `${current?.role} can SET ROLE to ${owner}, which`
    violations.push(`${subject} owns the tenant tables ${tables.join(', ')}`)
  }
  return violations
}

/**
 * Refuses to go on when row level security would not hold for this connection: a wrong `DATABASE_URL` (the migration
 * owner, `postgres`) would otherwise turn tenant isolation off without a sign. Called by an app's composition root,
 * right after `createDb`, before it serves anything.
 */
export async function assertRowLevelSecurityApplies(db: Database): Promise<void> {
  const violations = await findRowLevelSecurityBypasses(db)
  if (violations.length === 0) return
  throw new Error(
    `Refusing to start: row level security does not apply to the database role (${violations.join('; ')}). ` +
      'Connect as a login role that inherits the application role and owns no table, as the Roles section of ' +
      'packages/infra/database/README.md describes.',
  )
}
