import { createPgliteDb, type PgliteDb } from '@tc96/test-kit/pglite'
import { join } from 'node:path'
import * as schema from './schema'

/**
 * The fixture migrations of the family live in `@tc96/auth-testing` (`packages/auth/testing/drizzle`), and this
 * package generates them there (`bun run db:generate`, CORE-04 decision 4). The kit depends on `schemas`, so the tests
 * of `schemas` never import it: they read the folder by its path. Moving the kit or its `drizzle/` folder breaks
 * this path, and with it test/drift.test.ts and test/tables/migrations.test.ts: move test/drizzle.config.ts's `out`
 * along with it.
 */
export const fixtureMigrationsFolder = join(import.meta.dir, '..', '..', 'testing', 'drizzle')

/** PGlite in memory, built from the fixture migrations: the SQL a consumer's deploy would run. */
export const createFixtureDb = () => createPgliteDb({ schema, migrationsFolder: fixtureMigrationsFolder })

export type FixtureDb = PgliteDb<typeof schema>
