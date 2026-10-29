import { createTestDb as createPostgres } from '@tc96/database/testing'
import { users } from '@tc96/users/schema'

/**
 * A real PostgreSQL in-process (PGlite), built from this app's own migrations: the tests run the
 * same SQL the deploy runs.
 */
export const createTestDb = () => createPostgres({ users }, { migrationsFolder: `${import.meta.dir}/../drizzle` })
