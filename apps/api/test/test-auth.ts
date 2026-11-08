import { createAuth } from '@tc96/core-auth-config'
import type { Database } from '@tc96/database'
import * as schema from '@tc96/database/schemas'

// Fixed options, so no test reads a developer's .env.
export const createTestAuth = (db: Database) =>
  createAuth(db, { schema, secret: 'test-secret-at-least-32-characters-long', baseURL: 'http://localhost:3000' })
