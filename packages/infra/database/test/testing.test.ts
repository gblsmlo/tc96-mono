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

  test('I84: two databases in one run share no rows, and each holds the full migration history', async () => {
    const first = await createTestDb()
    await first.insert(users).values({ name: 'Ada', email: 'ada@example.com' })
    // Created after the first wrote a row: a database built from a shared template must still start empty.
    const second = await createTestDb()
    expect(await second.select().from(users)).toHaveLength(0)
    await second.insert(users).values({ name: 'Grace', email: 'grace@example.com' })
    expect((await first.select().from(users)).map((row) => row.email)).toEqual(['ada@example.com'])
    expect((await second.select().from(users)).map((row) => row.email)).toEqual(['grace@example.com'])

    const journal = (await Bun.file(`${import.meta.dir}/../drizzle/meta/_journal.json`).json()) as {
      entries: unknown[]
    }
    for (const db of [first, second]) {
      const { rows } = await db.execute(sql`select count(*)::int as n from drizzle.__drizzle_migrations`)
      expect(rows[0]).toEqual({ n: journal.entries.length })
    }
    await first.$client.close()
    await second.$client.close()
  })
})
