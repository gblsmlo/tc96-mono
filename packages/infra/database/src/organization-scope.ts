import { sql } from 'drizzle-orm'
import type { Database } from './clients/postgres'
import { ORGANIZATION_SETTING } from './schemas/tenancy'

/**
 * Runs `run` in a transaction whose RLS policies see only `organizationId`. The setting is local to
 * the transaction (`set_config(..., true)`), so it never leaks through the connection pool. Nested
 * inside a scope of the same organization it only runs `run`; for another organization it throws.
 */
export async function withOrganization<T>(
  db: Database,
  organizationId: number,
  run: (tx: Database) => Promise<T>,
): Promise<T> {
  if (!Number.isSafeInteger(organizationId) || organizationId <= 0) {
    throw new TypeError('organizationId must be a positive integer')
  }
  return db.transaction(async (tx) => {
    const result = await tx.execute(sql`select nullif(current_setting(${ORGANIZATION_SETTING}, true), '') as current`)
    // Bun SQL returns the rows as an array, PGlite wraps them in `{ rows }`.
    const [row] = (Array.isArray(result) ? result : (result as { rows: unknown[] }).rows) as {
      current: string | null
    }[]
    const current = row?.current
    if (current == null) {
      await tx.execute(sql`select set_config(${ORGANIZATION_SETTING}, ${String(organizationId)}, true)`)
    } else if (current !== String(organizationId)) {
      throw new Error(`withOrganization(${organizationId}) nested inside the scope of organization ${current}`)
    }
    return run(tx)
  })
}
