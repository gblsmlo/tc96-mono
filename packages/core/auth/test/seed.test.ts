import { describe, expect, test } from 'bun:test'
import { users } from '@tc96/database/schemas'
import { SEED_PASSWORD, seedUsers } from '@tc96/database/seeds'
import { createTestDb } from '@tc96/database/testing'
import { createAuth } from '../src'

// @tc96/database writes the accounts in Better Auth's shape, but only Better Auth can say whether
// they work: every seeded user must sign in with its email and the seed password.

describe('the users seed', () => {
  test('writes users who sign in through Better Auth', async () => {
    const db = await createTestDb()
    await seedUsers(db, 2)
    const auth = createAuth(db, { secret: 'test-secret-at-least-32-characters-long', baseURL: 'http://localhost:3000' })
    for (const { email } of await db.select({ email: users.email }).from(users)) {
      const res = await auth.api.signInEmail({ body: { email, password: SEED_PASSWORD }, asResponse: true })
      expect(res.status, email).toBe(200)
    }
    await db.$client.close()
  })
})
