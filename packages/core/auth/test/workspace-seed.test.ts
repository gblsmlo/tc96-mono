import { describe, expect, test } from 'bun:test'
import { accounts } from '@tc96/database/schemas'
import { SEED_OWNER_EMAIL, SEED_PASSWORD, seedWorkspace } from '@tc96/database/seeds'
import { verifyPassword } from 'better-auth/crypto'
import { createTestAuth, testPasswordHasher } from '../src/testing'
import { freshDb } from './db'

// I81 (AC-50): the workspace seed takes a hasher like the users seed does. A fast one keeps the owner able to sign in;
// with no option the stored hash is the one `db:seed` writes, which Better Auth's default verifier accepts.

describe('the workspace seed', () => {
  test('with the test hasher writes an owner who signs in with the seed password and not with another', async () => {
    const db = await freshDb()
    await seedWorkspace(db, { hashPassword: (password) => testPasswordHasher.hash(password) })
    const auth = createTestAuth(db)
    const ok = await auth.api.signInEmail({
      body: { email: SEED_OWNER_EMAIL, password: SEED_PASSWORD },
      asResponse: true,
    })
    expect(ok.status).toBe(200)
    const wrong = await auth.api.signInEmail({
      body: { email: SEED_OWNER_EMAIL, password: 'not-the-seed-password' },
      asResponse: true,
    })
    expect(wrong.status).toBe(401)
  })

  test('with no option writes a hash the default verifier accepts', async () => {
    const db = await freshDb()
    await seedWorkspace(db)
    const [account] = await db.select().from(accounts)
    expect(await verifyPassword({ hash: account?.password ?? '', password: SEED_PASSWORD })).toBe(true)
  })
})
