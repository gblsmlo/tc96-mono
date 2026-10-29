import { describe, expect, test } from 'bun:test'
import { userInsertSchema, users } from '../src/schemas'
import { seedUsers } from '../src/seeds'
import { createTestDb } from '../src/testing'

// The table's side only: the rows fit the columns. Whether they pass the business rules is checked
// by the core package that owns those rules.

describe('seedUsers', () => {
  test('writes the given number of users, each one a valid insert for the table', async () => {
    const db = await createTestDb()
    await seedUsers(db, 10)
    const rows = await db.select({ name: users.name, email: users.email }).from(users)
    expect(rows).toHaveLength(10)
    for (const row of rows) expect(userInsertSchema.safeParse(row).success).toBe(true)
    await db.$client.close()
  })
})
