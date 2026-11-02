import { describe, expect, test } from 'bun:test'
import { createHash } from 'node:crypto'
import { accounts, userInsertSchema, users } from '../src/schemas'
import { eq } from 'drizzle-orm'
import { SEED_OWNER_EMAIL, SEED_PASSWORD, seedUsers, seedWorkspace } from '../src/seeds'
import { createTestDb } from '../src/testing'

// The table's side only: the rows fit the columns. Whether they pass the business rules is checked
// by the core package that owns those rules.

// Better Auth's scrypt costs seconds per call; these tests check the rows, not the hash (the auth package does).
const fastHash = async (password: string) => `fast$${createHash('sha256').update(password).digest('hex')}`

describe('seedUsers', () => {
  test('writes the given number of users, each one a valid insert for the table', async () => {
    const db = await createTestDb()
    await seedUsers(db, 10, { hashPassword: fastHash })
    const rows = await db.select().from(users)
    expect(rows).toHaveLength(10)
    for (const { name, email, emailVerified, image, createdAt, updatedAt } of rows) {
      expect(userInsertSchema.safeParse({ name, email }).success).toBe(true)
      expect({ emailVerified, image }).toEqual({ emailVerified: false, image: null })
      expect(updatedAt.getTime()).toBeGreaterThanOrEqual(createdAt.getTime())
    }
    await db.$client.close()
  })

  test('leaves the id sequence past the seeded ids, so the workspace owner inserts on an empty database', async () => {
    // What could go wrong: drizzle-seed writes explicit ids, the sequence stays at 1, and `db:seed` dies on users_pkey.
    const db = await createTestDb()
    await seedUsers(db, 20, { hashPassword: fastHash })
    await seedWorkspace(db, { hashPassword: fastHash })
    const [owner] = await db.select().from(users).where(eq(users.email, SEED_OWNER_EMAIL))
    expect(owner?.id).toBeGreaterThan(20)
    expect(await db.select().from(users)).toHaveLength(24)
    await db.$client.close()
  })

  test('gives every user the credential account a sign-up writes, with a hashed password', async () => {
    const db = await createTestDb()
    await seedUsers(db, 3, { hashPassword: fastHash })
    const rows = await db.select().from(accounts)
    expect(rows).toHaveLength(3)
    for (const row of rows) {
      expect(row).toMatchObject({ providerId: 'credential', accountId: String(row.userId) })
      expect(row.password).not.toBe(SEED_PASSWORD)
    }
    await db.$client.close()
  })
})
