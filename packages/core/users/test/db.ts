import { createTestDb as createPostgres } from '@tc96/database/testing'
import { users } from '../src/schema'

/**
 * An in-memory PostgreSQL with the users table, built from schema.ts itself. The package has no
 * migrations (each app owns its database and its ./drizzle), so the DDL comes from the schema.
 */
export const createTestDb = () => createPostgres({ users })
