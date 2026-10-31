import type { Database } from '@tc96/database'
import { type AuthOptions, createAuth } from './auth'

// Fixed options, so no test reads a developer's .env; an override changes what a test needs to.
export const createTestAuth = (db: Database, overrides: Partial<AuthOptions> = {}) =>
  createAuth(db, { secret: 'test-secret-at-least-32-characters-long', baseURL: 'http://localhost:3000', ...overrides })
