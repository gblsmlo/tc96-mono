import { PGlite } from '@electric-sql/pglite'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate } from 'drizzle-orm/pglite/migrator'

/**
 * PGlite in memory, built from a folder of Drizzle migrations (`<tag>.sql` and `meta/_journal.json`): the SQL a
 * consumer's deploy would run, with no Postgres and no Docker. `casing: 'snake_case'`, as every schema of the core.
 * A folder that is not a migrations folder makes the Drizzle migrator throw, as it would on a deploy.
 */
export async function createPgliteDb<TSchema extends Record<string, unknown>>({
  schema,
  migrationsFolder,
}: {
  schema: TSchema
  migrationsFolder: string
}) {
  const db = drizzle({ client: new PGlite(), schema, casing: 'snake_case' })
  await migrate(db, { migrationsFolder })
  return db
}

export type PgliteDb<TSchema extends Record<string, unknown>> = Awaited<ReturnType<typeof createPgliteDb<TSchema>>>
