import { PGlite } from '@electric-sql/pglite'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate } from 'drizzle-orm/pglite/migrator'

/**
 * A real PostgreSQL in memory (PGlite), for tests. Two ways to build its tables:
 *
 * - with `migrationsFolder`, from an app's own migrations, so the test runs the same SQL the
 *   deploy runs;
 * - without it, from the schema itself, through drizzle-kit: for a domain package, which has no
 *   migrations of its own.
 *
 * Test-only: PGlite and drizzle-kit are optional peers, present wherever tests run and absent
 * from a production install.
 *
 * @param schema - The tables, as the app or the package declares them.
 * @param options.migrationsFolder - Absolute, anchored on `import.meta.dir` (MONO-08).
 */
export async function createTestDb<TSchema extends Record<string, unknown>>(
  schema: TSchema,
  { migrationsFolder }: { migrationsFolder?: string } = {},
) {
  const db = drizzle({ client: new PGlite(), schema, casing: 'snake_case' })
  if (migrationsFolder) {
    await migrate(db, { migrationsFolder })
    return db
  }
  const { generateDrizzleJson, generateMigration } = await import('drizzle-kit/api')
  const ddl = await generateMigration(
    generateDrizzleJson({}),
    generateDrizzleJson(schema, undefined, undefined, 'snake_case'),
  )
  for (const statement of ddl) await db.execute(statement)
  return db
}
