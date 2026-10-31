import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import type { Database } from '@tc96/database'
import type { AuthOptions } from './auth'
import { buildAuth } from './builder'

// scrypt is slow on purpose and costs seconds per hash in tests; a salted SHA-256 is enough to prove a wrong
// password is refused. The `test$` prefix keeps Better Auth's default verifier from accepting it.
const digest = (salt: string, password: string) => createHash('sha256').update(`${salt}:${password}`).digest('hex')

/** Test-only: the shape of Better Auth's `emailAndPassword.password`. Production never imports it. */
export const testPasswordHasher = {
  async hash(password: string) {
    const salt = randomBytes(8).toString('hex')
    return `test$${salt}$${digest(salt, password)}`
  },
  async verify({ hash, password }: { hash: string; password: string }) {
    const [prefix, salt, expected] = hash.split('$')
    if (prefix !== 'test' || !salt || !expected) return false
    const actual = Buffer.from(digest(salt, password))
    const wanted = Buffer.from(expected)
    return actual.length === wanted.length && timingSafeEqual(actual, wanted)
  },
}

// Fixed options, so no test reads a developer's .env; an override changes what a test needs to.
export const createTestAuth = (db: Database, overrides: Partial<AuthOptions> = {}) =>
  buildAuth(
    db,
    { secret: 'test-secret-at-least-32-characters-long', baseURL: 'http://localhost:3000', ...overrides },
    testPasswordHasher,
  )
