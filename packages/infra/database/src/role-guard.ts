import { type SQL, sql } from 'drizzle-orm'
import type { Database } from './clients/postgres'

type Identity = { session_user: string; current_user: string }
type RoleRow = { role: string; superuser: boolean; bypassrls: boolean; is_self: boolean }
type OwnedRow = { table_name: string; owner: string }

async function rows<T>(db: Database, query: SQL): Promise<T[]> {
  const result = await db.execute(query)
  // Bun SQL returns the rows as an array, PGlite wraps them in `{ rows }`.
  return (Array.isArray(result) ? result : (result as { rows: unknown[] }).rows) as T[]
}

/** Why row level security would not hold for `subject` or for a role it is a member of, one message each. */
async function bypassesOf(db: Database, subject: string, label: string): Promise<string[]> {
  const roles = await rows<RoleRow>(
    db,
    sql`select rolname as role, rolsuper as superuser, rolbypassrls as bypassrls, rolname = ${subject} as is_self
      from pg_roles where pg_has_role(${subject}, oid, 'MEMBER') order by rolname`,
  )
  const self = roles.find((row) => row.is_self)
  // A superuser is a member of every role: listing them all would bury the one reason that matters.
  if (self?.superuser) return [`${label} is a superuser`]

  const via = (role: string) => (role === subject ? label : `${label} is a member of ${role}, which`)
  const violations: string[] = []
  for (const row of roles) {
    if (row.superuser) violations.push(`${via(row.role)} is a superuser`)
    else if (row.bypassrls) violations.push(`${via(row.role)} has BYPASSRLS`)
  }

  const owned = await rows<OwnedRow>(
    db,
    sql`select relname as table_name, pg_get_userbyid(relowner) as owner from pg_class
      where relnamespace = 'public'::regnamespace and relkind in ('r', 'p') and relrowsecurity
        and pg_has_role(${subject}, relowner, 'MEMBER')
      order by relname`,
  )
  const byOwner = new Map<string, string[]>()
  for (const row of owned) byOwner.set(row.owner, [...(byOwner.get(row.owner) ?? []), row.table_name])
  for (const [owner, tables] of byOwner) violations.push(`${via(owner)} owns the tenant tables ${tables.join(', ')}`)
  return violations
}

/**
 * Every reason row level security would not hold for this connection, one message each; `[]` when it holds. Row
 * level security does not apply to a superuser, to a role with `BYPASSRLS`, or to the owner of a table, who can also
 * turn it off. Membership counts as the role itself, since a member can `SET ROLE` to it. Both roles of the
 * connection are judged: the one it authenticated as (`session_user`), which `RESET ROLE` returns to, and the one in
 * use (`current_user`), which a `role` startup option can make different. Tenant tables are the tables of the
 * `public` schema with row level security enabled.
 */
export async function findRowLevelSecurityBypasses(db: Database): Promise<string[]> {
  const [identity] = await rows<Identity>(db, sql`select session_user, current_user`)
  if (!identity) throw new Error('the database did not answer session_user and current_user')
  const { session_user: session, current_user: current } = identity
  if (session === current) return bypassesOf(db, current, current)
  return [
    ...(await bypassesOf(db, session, `${session}, the role the connection authenticated as,`)),
    ...(await bypassesOf(db, current, current)),
  ]
}

/**
 * Refuses to go on when row level security would not hold for this connection: a wrong `DATABASE_URL` (the migration
 * owner, `postgres`, even with a `role` startup option) would otherwise turn tenant isolation off without a sign.
 * Called by an app's composition root, right after `createDb`, before it serves anything; a role changed while the
 * app runs is seen at the next boot.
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
