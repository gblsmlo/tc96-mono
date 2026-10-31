import { describe, expect, test } from 'bun:test'
import { accounts, users } from '@tc96/database/schemas'
import { SEED_PASSWORD, seedUsers } from '@tc96/database/seeds'
import { verifyPassword } from 'better-auth/crypto'
import { createAuth } from '../src'
import { createTestAuth, testPasswordHasher } from '../src/testing'
import { freshDb } from './db'

// @tc96/database writes the accounts in Better Auth's shape, but only Better Auth can say whether
// they work: every seeded user must sign in with its email and the seed password.

describe('the users seed', () => {
  test('writes users who sign in through Better Auth', async () => {
    const db = await freshDb()
    await seedUsers(db, 2, { hashPassword: (password) => testPasswordHasher.hash(password) })
    const auth = createTestAuth(db)
    for (const { email } of await db.select({ email: users.email }).from(users)) {
      const res = await auth.api.signInEmail({ body: { email, password: SEED_PASSWORD }, asResponse: true })
      expect(res.status, email).toBe(200)
    }
  })

  test('with no options writes a hash the default verifier accepts, so a seeded user signs in through createAuth', async () => {
    const db = await freshDb()
    await seedUsers(db, 1)
    const [account] = await db.select().from(accounts)
    expect(await verifyPassword({ hash: account?.password ?? '', password: SEED_PASSWORD })).toBe(true)
    const [user] = await db.select({ email: users.email }).from(users)
    const auth = createAuth(db, { secret: 'test-secret-at-least-32-characters-long', baseURL: 'http://localhost:3000' })
    const res = await auth.api.signInEmail({
      body: { email: user?.email ?? '', password: SEED_PASSWORD },
      asResponse: true,
    })
    expect(res.status).toBe(200)
  })
})
