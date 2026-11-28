import { describe, expect, test } from 'bun:test'
import { createUserBody } from '@tc96/users/contract'
import { users } from '../src/schemas'
import { seedUsers } from '../src/seeds'
import { createTestDb } from '../src/testing'

// The seed against the table and against the domain's contract: every seeded user fits the columns and is a body the
// api would accept, already normalized. The contract comes from @tc96/users, the domain this package implements
// (ADR-0011: an infra test may import it).

describe('seedUsers', () => {
  test('writes the given number of users, with the columns the table fills by default', async () => {
    const db = await createTestDb()
    await seedUsers(db, 10)
    const rows = await db.select().from(users)
    expect(rows).toHaveLength(10)
    for (const { emailVerified, image, createdAt, updatedAt } of rows) {
      expect({ emailVerified, image }).toEqual({ emailVerified: false, image: null })
      expect(updatedAt.getTime()).toBeGreaterThanOrEqual(createdAt.getTime())
    }
    await db.$client.close()
  })

  test('writes only users that pass createUserBody unchanged', async () => {
    const db = await createTestDb()
    await seedUsers(db, 10)
    const rows = await db.select({ name: users.name, email: users.email }).from(users)
    for (const row of rows) expect(createUserBody.parse(row)).toEqual(row)
    await db.$client.close()
  })
})
