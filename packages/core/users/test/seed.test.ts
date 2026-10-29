import { describe, expect, test } from 'bun:test'
import { users } from '@tc96/database/schemas'
import { seedUsers } from '@tc96/database/seeds'
import { createTestDb } from '@tc96/database/testing'
import { createUserBody } from '../src'

// The development data lives in @tc96/database, which knows no business rule. This is where the
// rules live, so this is where the seed is held to them: every seeded user is a body the api would
// accept, already normalized.

describe('the users seed', () => {
  test('writes only users that pass createUserBody unchanged', async () => {
    const db = await createTestDb()
    await seedUsers(db, 10)
    const rows = await db.select({ name: users.name, email: users.email }).from(users)
    expect(rows).toHaveLength(10)
    for (const row of rows) expect(createUserBody.parse(row)).toEqual(row)
    await db.$client.close()
  })
})
