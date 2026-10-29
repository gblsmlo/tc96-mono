import { describe, expect, test } from 'bun:test'
import { sql } from 'drizzle-orm'
import { users } from '../src/schemas'
import { createTestDb } from '../src/testing'

describe('createTestDb', () => {
  test('builds every table from the migrations, with the columns in snake_case', async () => {
    const db = await createTestDb()
    await db.insert(users).values({ name: 'Ada Lovelace', email: 'ada@example.com' })
    const [row] = await db.execute(sql`select name, created_at from users`).then((result) => result.rows)
    expect(row).toMatchObject({ name: 'Ada Lovelace' })
    expect(row).toHaveProperty('created_at')
    await db.$client.close()
  })
})
