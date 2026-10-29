import { createAuth } from '@tc96/auth'
import type { Database } from '@tc96/database'

// Fixed options, so no test reads a developer's .env.
export const createTestAuth = (db: Database) =>
  createAuth(db, { secret: 'test-secret-at-least-32-characters-long', baseURL: 'http://localhost:3000' })
