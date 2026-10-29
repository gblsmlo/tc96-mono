import { describe, expect, test } from 'bun:test'
import { sql } from 'drizzle-orm'
import { integer, pgTable, text } from 'drizzle-orm/pg-core'
import { createTestDb } from '../src/testing'

const notes = pgTable('notes', { id: integer().primaryKey(), bodyText: text().notNull() })

describe('createTestDb', () => {
  test('builds the tables from the schema, in snake_case, when no migrations folder is given', async () => {
    const db = await createTestDb({ notes })
    await db.insert(notes).values({ id: 1, bodyText: 'hello' })
    const [row] = await db.execute(sql`select body_text from notes`).then((result) => result.rows)
    expect(row).toEqual({ body_text: 'hello' })
    await db.$client.close()
  })
})
