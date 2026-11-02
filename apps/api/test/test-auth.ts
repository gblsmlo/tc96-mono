import { createTestAuth as createAuthWithFastHasher } from '@tc96/auth/testing'
import type { Database } from '@tc96/database'

export const TEST_WEB_URL = 'http://localhost:5000'
export const TEST_ADMIN_URL = 'http://localhost:4000'

// Fixed options, so no test reads a developer's .env; the trusted origins are the ones the composition root passes.
// The password hasher is the fast test one from `@tc96/auth/testing`, so sign-ups do not pay for scrypt.
export const createTestAuth = (db: Database, overrides: Parameters<typeof createAuthWithFastHasher>[1] = {}) =>
  createAuthWithFastHasher(db, {
    trustedOrigins: [TEST_WEB_URL, TEST_ADMIN_URL],
    ...overrides,
  })
