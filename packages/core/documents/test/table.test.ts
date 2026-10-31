import { beforeAll, describe, expect, test } from 'bun:test'
import { documents, records } from '@tc96/database/schemas'
import { createTestDb, seedWorkspaces } from '@tc96/database/testing'
import { eq } from 'drizzle-orm'

type Db = Awaited<ReturnType<typeof createTestDb>>
let db: Db
let a: { organizationId: number; ownerId: number }
let b: { organizationId: number }

beforeAll(async () => {
  db = await createTestDb()
  ;({ a, b } = await seedWorkspaces(db))
})

const record = async (organizationId: number, type: 'note' | 'document') => {
  const [row] = await db.insert(records).values({ type, organizationId }).returning({ id: records.id })
  if (!row) throw new Error('setup: record not created')
  return row.id
}

async function document(values: Partial<typeof documents.$inferInsert> = {}) {
  const targetRecordId = await record(a.organizationId, 'note')
  const id = await record(a.organizationId, 'document')
  return {
    id,
    organizationId: a.organizationId,
    targetRecordId,
    kind: 'link',
    status: 'available',
    name: 'Spec',
    url: 'https://example.com/a',
    createdByUserId: a.ownerId,
    confirmedAt: new Date(),
    ...values,
  } satisfies typeof documents.$inferInsert
}

const refused = (query: PromiseLike<unknown>) =>
  Promise.resolve(query).then(
    () => false,
    () => true,
  )

describe('documents table', () => {
  test('a link is stored available and confirmed; a file is stored pending and unconfirmed', async () => {
    const link = await document()
    const file = await document({
      kind: 'file',
      status: 'pending',
      url: null,
      confirmedAt: null,
      sizeBytes: 5 * 1024 ** 3,
    })
    const rows = await db.insert(documents).values([link, file]).returning()
    expect(rows.map((row) => row.status).sort()).toEqual(['available', 'pending'])
    expect(rows.find((row) => row.kind === 'file')?.sizeBytes).toBe(5 * 1024 ** 3)
  })

  test('C17: an available row without confirmedAt is refused', async () => {
    expect(await refused(db.insert(documents).values(await document({ status: 'available', confirmedAt: null })))).toBe(
      true,
    )
  })

  test('C17: a pending row with confirmedAt is refused', async () => {
    expect(
      await refused(db.insert(documents).values(await document({ status: 'pending', confirmedAt: new Date() }))),
    ).toBe(true)
  })

  test('confirming a pending row needs both columns in one write', async () => {
    const [row] = await db
      .insert(documents)
      .values(await document({ kind: 'file', status: 'pending', url: null, confirmedAt: null }))
      .returning()
    expect(await refused(db.update(documents).set({ status: 'available' }).where(eq(documents.id, row!.id)))).toBe(true)
    await db.update(documents).set({ status: 'available', confirmedAt: new Date() }).where(eq(documents.id, row!.id))
    const [after] = await db.select().from(documents).where(eq(documents.id, row!.id))
    expect(after?.status).toBe('available')
  })

  test('a target of another workspace is refused', async () => {
    const foreign = await record(b.organizationId, 'note')
    expect(await refused(db.insert(documents).values(await document({ targetRecordId: foreign })))).toBe(true)
  })

  test('deleting the target deletes its documents', async () => {
    const values = await document()
    await db.insert(documents).values(values)
    await db.delete(records).where(eq(records.id, values.targetRecordId))
    expect(await db.select().from(documents).where(eq(documents.id, values.id))).toHaveLength(0)
  })
})
