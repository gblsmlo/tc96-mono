import { createAuth } from '@tc96/auth-config'
import type { FixtureDb } from '@tc96/auth-testing/db'
import * as schema from '@tc96/auth-testing/schema'

// Fixed options, so no test reads a developer's .env.
export const createTestAuth = (db: FixtureDb) =>
  createAuth(db, { schema, secret: 'test-secret-at-least-32-characters-long', baseURL: 'http://localhost:3000' })
