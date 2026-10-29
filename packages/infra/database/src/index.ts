import { SQL } from 'bun'
import { drizzle } from 'drizzle-orm/bun-sql'
import { migrate } from 'drizzle-orm/bun-sql/migrator'
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core'

/**
 * Any Postgres driver (Bun SQL in production, PGlite in the tests) and any transaction opened on
 * one, since a PgTransaction is a PgDatabase. Two uses:
 *
 * - `Database`, with no argument: the open type the domain packages take as their first argument
 *   (DRZ-CORE-03). They know their own tables, not the schema each app assembles, so the schema
 *   generic stays open and any app's client fits.
 * - `Database<typeof schema>`: the typed client of one app, whose schema it knows.
 */
export type Database<TSchema extends Record<string, unknown> | undefined = undefined> =
  TSchema extends Record<string, unknown>
    ? PgDatabase<PgQueryResultHKT, TSchema>
    : // oxlint-disable-next-line typescript/no-explicit-any -- the schema generic is deliberately open
      PgDatabase<PgQueryResultHKT, any, any>

/**
 * The production client: Bun SQL, with the columns in snake_case, as every drizzle config in the
 * monorepo declares. The app passes the tables of its own database, and only those.
 *
 * @param url - The app's `DATABASE_URL`.
 * @param schema - The tables this database holds, from the domain packages and the app.
 */
export const connectPostgres = <TSchema extends Record<string, unknown>>(url: string, schema: TSchema) =>
  drizzle({ client: new SQL(url), schema, casing: 'snake_case' })

/**
 * Applies what is pending in an app's migrations folder, then closes the connection — DRZ-MIG-02.
 * The migrations stay in the app, because each database belongs to the app that deploys it.
 *
 * @param url - The app's `DATABASE_URL`.
 * @param migrationsFolder - Absolute, anchored by the caller on `import.meta.dir`, never on the
 *   working directory (MONO-08).
 */
export async function migratePostgres(url: string, migrationsFolder: string) {
  const db = drizzle({ client: new SQL(url), casing: 'snake_case' })
  await migrate(db, { migrationsFolder })
  await db.$client.close()
}
