import { sql } from 'drizzle-orm'
import type { Database } from './clients/postgres'
import { ORGANIZATION_SETTING } from './schemas/tenancy'

/**
 * Runs `run` in a transaction whose RLS policies see only `organizationId`. The setting is local to
 * the transaction (`set_config(..., true)`), so it never leaks through the connection pool. Do not
 * nest it with a different organization: the inner call is a savepoint and the setting outlives it.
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
    await tx.execute(sql`select set_config(${ORGANIZATION_SETTING}, ${String(organizationId)}, true)`)
    return run(tx)
  })
}
