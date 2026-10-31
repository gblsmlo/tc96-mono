import { createAuth } from '@tc96/auth'
import type { Database } from '@tc96/database'

export const TEST_WEB_URL = 'http://localhost:5000'
export const TEST_ADMIN_URL = 'http://localhost:4000'

// Fixed options, so no test reads a developer's .env; the trusted origins are the ones the composition root passes.
export const createTestAuth = (db: Database, overrides: Partial<Parameters<typeof createAuth>[1]> = {}) =>
  createAuth(db, {
    secret: 'test-secret-at-least-32-characters-long',
    baseURL: 'http://localhost:3000',
    trustedOrigins: [TEST_WEB_URL, TEST_ADMIN_URL],
    ...overrides,
  })
