import { createAuth } from '@tc96/auth-config'
import * as schema from '@tc96/database/schemas'
import type { TestDb } from '@tc96/database/testing'

// Fixed options, so no test reads a developer's .env.
export const createTestAuth = (db: TestDb) =>
  createAuth(db, { schema, secret: 'test-secret-at-least-32-characters-long', baseURL: 'http://localhost:3000' })
