import { afterAll, describe, expect, test } from 'bun:test'
import { sql } from 'drizzle-orm'
import { integer, pgTable, text } from 'drizzle-orm/pg-core'
import { mkdir, mkdtemp, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { createPgliteDb } from '../src/pglite'

const OUTPUT = join(import.meta.dir, '..', '.test-output')
const created: string[] = []

afterAll(() => Promise.all(created.map((dir) => rm(dir, { recursive: true, force: true }))))

const notes = pgTable('notes', { id: integer().primaryKey(), noteBody: text().notNull() })

// A migrations folder as drizzle-kit writes it: the SQL of each migration and the journal that orders them.
const migrationsFolder = async (statements: string) => {
  await mkdir(OUTPUT, { recursive: true })
  const folder = await mkdtemp(join(OUTPUT, 'migrations-'))
  created.push(folder)
  await Bun.write(join(folder, '0000_init.sql'), statements)
  await Bun.write(
    join(folder, 'meta', '_journal.json'),
    JSON.stringify({
      version: '7',
      dialect: 'postgresql',
      entries: [{ idx: 0, version: '7', when: 1, tag: '0000_init', breakpoints: true }],
    }),
  )
  return folder
}

describe('createPgliteDb', () => {
  test('applies the migrations of a folder and answers a query through the schema, in snake_case', async () => {
    const folder = await migrationsFolder('CREATE TABLE "notes" ("id" integer PRIMARY KEY, "note_body" text NOT NULL);')
    const db = await createPgliteDb({ schema: { notes }, migrationsFolder: folder })

    await db.insert(notes).values({ id: 1, noteBody: 'first' })
    expect(await db.select().from(notes)).toEqual([{ id: 1, noteBody: 'first' }])
    expect(await db.query.notes.findFirst()).toEqual({ id: 1, noteBody: 'first' })
    await db.$client.close()
  })

  test('each call is a database of its own', async () => {
    const folder = await migrationsFolder('CREATE TABLE "notes" ("id" integer PRIMARY KEY, "note_body" text NOT NULL);')
    const first = await createPgliteDb({ schema: { notes }, migrationsFolder: folder })
    const second = await createPgliteDb({ schema: { notes }, migrationsFolder: folder })

    await first.insert(notes).values({ id: 1, noteBody: 'only here' })
    expect(await second.execute(sql`select count(*)::int as count from notes`)).toMatchObject({ rows: [{ count: 0 }] })
    await Promise.all([first.$client.close(), second.$client.close()])
  })

  test('a folder without migrations makes it throw, as a deploy would', async () => {
    await mkdir(OUTPUT, { recursive: true })
    const empty = await mkdtemp(join(OUTPUT, 'empty-'))
    created.push(empty)
    // Awaited: an unawaited `rejects` lets the test end before the assertion settles (BUN-TEST-17).
    await expect(createPgliteDb({ schema: { notes }, migrationsFolder: empty })).rejects.toThrow()
  })
})
