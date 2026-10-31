import { beforeAll, describe, expect, test } from 'bun:test'
import { accounts } from '@tc96/database/schemas'
import { verifyPassword } from 'better-auth/crypto'
import { createAuth } from '../src'
import { createTestAuth, testPasswordHasher } from '../src/testing'
import { freshDb } from './db'

// Production keeps Better Auth's scrypt; only createTestAuth swaps in the fast hasher.

const options = { secret: 'test-secret-at-least-32-characters-long', baseURL: 'http://localhost:3000' }
const password = 'correct horse battery'

let db: Awaited<ReturnType<typeof freshDb>>
beforeAll(async () => {
  db = await freshDb()
})

const storedHash = async (email: string) => {
  const rows = await db.select({ password: accounts.password, id: accounts.accountId }).from(accounts)
  const row = rows.at(-1)
  if (!row?.password) throw new Error(`setup: no hash for ${email}`)
  return row.password
}

describe('createAuth with no hasher', () => {
  test('stores a hash the default verifier accepts for the password and refuses for a wrong one', async () => {
    const auth = createAuth(db, options)
    await auth.api.signUpEmail({ body: { name: 'Prod User', email: 'prod@example.com', password } })
    const hash = await storedHash('prod@example.com')
    expect(await verifyPassword({ hash, password })).toBe(true)
    expect(await verifyPassword({ hash, password: 'wrong password' })).toBe(false)
  })
})

describe('createTestAuth', () => {
  test('signs in with the right password, refuses a wrong one, and stores no plaintext', async () => {
    const auth = createTestAuth(db)
    await auth.api.signUpEmail({ body: { name: 'Test User', email: 'test@example.com', password } })
    const ok = await auth.api.signInEmail({ body: { email: 'test@example.com', password }, asResponse: true })
    const bad = await auth.api.signInEmail({ body: { email: 'test@example.com', password: 'wrong' }, asResponse: true })
    expect(ok.status).toBe(200)
    expect(bad.status).toBe(401)
    const hash = await storedHash('test@example.com')
    expect(hash).not.toContain(password)
    expect(hash).not.toBe(password)
  })

  test('stores a hash the default verifier refuses, so the test hasher cannot pass for scrypt', async () => {
    const hash = await testPasswordHasher.hash(password)
    expect(await verifyPassword({ hash, password }).catch(() => false)).toBe(false)
  })
})

describe('testPasswordHasher', () => {
  test('verifies its own hash and refuses a wrong password or a foreign hash', async () => {
    const hash = await testPasswordHasher.hash(password)
    expect(await testPasswordHasher.verify({ hash, password })).toBe(true)
    expect(await testPasswordHasher.verify({ hash, password: 'wrong' })).toBe(false)
    expect(await testPasswordHasher.verify({ hash: 'salt:key', password })).toBe(false)
  })
})
