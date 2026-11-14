import { createPgliteDb, type PgliteDb } from '@tc96/test-kit/pglite'
import { fixtureMigrationsFolder } from './migrations'
import * as schema from './schema'

/** PGlite in memory, built from the fixture migrations of the family over the fixture schema. */
export const createFixtureDb = () => createPgliteDb({ schema, migrationsFolder: fixtureMigrationsFolder })

export type FixtureDb = PgliteDb<typeof schema>
