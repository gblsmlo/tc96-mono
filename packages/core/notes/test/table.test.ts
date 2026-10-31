import { beforeAll, describe, expect, test } from 'bun:test'
import { notes, records } from '@tc96/database/schemas'
import { createTestDb, seedWorkspaces } from '@tc96/database/testing'
import { isSqlState } from '@tc96/shared'
import { eq } from 'drizzle-orm'

type Db = Awaited<ReturnType<typeof createTestDb>>
let db: Db
let a: { organizationId: number; ownerId: number }
let b: { organizationId: number }

beforeAll(async () => {
  db = await createTestDb()
  ;({ a, b } = await seedWorkspaces(db))
})

const body = [{ type: 'p', children: [{ text: 'hello', bold: true }] }]

async function note(organizationId: number, values: Partial<typeof notes.$inferInsert> = {}) {
  const [record] = await db.insert(records).values({ type: 'note', organizationId }).returning({ id: records.id })
  if (!record) throw new Error('setup: record not created')
  return { id: record.id, organizationId, ownerUserId: a.ownerId, title: 'N', body, ...values }
}

describe('notes table', () => {
  test('carries its workspace and the author, and the body round-trips unchanged (AC-31)', async () => {
    const [row] = await db
      .insert(notes)
      .values(await note(a.organizationId))
      .returning()
    expect(row).toMatchObject({ organizationId: a.organizationId, ownerUserId: a.ownerId, body })
  })

  test('a note of another workspace than its record is refused (23503)', async () => {
    const values = await note(a.organizationId)
    const error = await Promise.resolve(db.insert(notes).values({ ...values, organizationId: b.organizationId })).then(
      () => null,
      (caught: unknown) => caught,
    )
    expect(error).not.toBeNull()
    expect(isSqlState(error, '23503')).toBe(true)
  })

  test('a note without a body is refused (23502 not-null)', async () => {
    const values = await note(a.organizationId)
    const error = await Promise.resolve(
      db.insert(notes).values({ ...values, body: null as unknown as unknown[] }),
    ).then(
      () => null,
      (caught: unknown) => caught,
    )
    expect(error).not.toBeNull()
  })

  test('deleting the record deletes the note', async () => {
    const values = await note(a.organizationId)
    await db.insert(notes).values(values)
    await db.delete(records).where(eq(records.id, values.id))
    expect(await db.select().from(notes).where(eq(notes.id, values.id))).toHaveLength(0)
  })
})
