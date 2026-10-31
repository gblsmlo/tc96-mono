import { beforeAll, describe, expect, test } from 'bun:test'
import { recordLinks, recordTags, records, savedViews, tags } from '@tc96/database/schemas'
import { createTestDb, seedWorkspaces } from '@tc96/database/testing'
import { isSqlState } from '@tc96/shared'
import { eq } from 'drizzle-orm'

type Db = Awaited<ReturnType<typeof createTestDb>>
let db: Db
let a: { organizationId: number; ownerId: number; memberId: number }
let b: { organizationId: number }

beforeAll(async () => {
  db = await createTestDb()
  ;({ a, b } = await seedWorkspaces(db))
})

const record = async (organizationId: number, type: 'task' | 'note' = 'task') => {
  const [row] = await db.insert(records).values({ type, organizationId }).returning({ id: records.id })
  if (!row) throw new Error('setup: record not created')
  return row.id
}

const failure = (query: PromiseLike<unknown>) =>
  Promise.resolve(query).then(
    () => null,
    (caught: unknown) => caught,
  )

describe('record_links table', () => {
  test('C20: a link whose two ends are the same record is refused (23514)', async () => {
    const id = await record(a.organizationId)
    const error = await failure(
      db.insert(recordLinks).values({ organizationId: a.organizationId, fromRecordId: id, toRecordId: id }),
    )
    expect(isSqlState(error, '23514')).toBe(true)
  })

  test('C20: a second row for the same pair is refused, in the same order and in the reverse (23505)', async () => {
    const x = await record(a.organizationId)
    const y = await record(a.organizationId)
    await db.insert(recordLinks).values({ organizationId: a.organizationId, fromRecordId: x, toRecordId: y })
    const same = await failure(
      db.insert(recordLinks).values({ organizationId: a.organizationId, fromRecordId: x, toRecordId: y }),
    )
    const reverse = await failure(
      db.insert(recordLinks).values({ organizationId: a.organizationId, fromRecordId: y, toRecordId: x }),
    )
    expect(isSqlState(same, '23505')).toBe(true)
    expect(isSqlState(reverse, '23505')).toBe(true)
  })

  test('two different pairs sharing one record are accepted', async () => {
    const x = await record(a.organizationId)
    const y = await record(a.organizationId)
    const z = await record(a.organizationId, 'note')
    await db.insert(recordLinks).values({ organizationId: a.organizationId, fromRecordId: x, toRecordId: y })
    await db.insert(recordLinks).values({ organizationId: a.organizationId, fromRecordId: x, toRecordId: z })
    expect(await db.select().from(recordLinks).where(eq(recordLinks.fromRecordId, x))).toHaveLength(2)
  })

  test('an end of another workspace is refused (23503)', async () => {
    const mine = await record(a.organizationId)
    const foreign = await record(b.organizationId)
    const error = await failure(
      db.insert(recordLinks).values({ organizationId: a.organizationId, fromRecordId: mine, toRecordId: foreign }),
    )
    expect(isSqlState(error, '23503')).toBe(true)
  })

  test('deleting an end deletes the link', async () => {
    const x = await record(a.organizationId)
    const y = await record(a.organizationId)
    await db.insert(recordLinks).values({ organizationId: a.organizationId, fromRecordId: x, toRecordId: y })
    await db.delete(records).where(eq(records.id, y))
    expect(await db.select().from(recordLinks).where(eq(recordLinks.fromRecordId, x))).toHaveLength(0)
  })
})

describe('tags and record_tags tables', () => {
  const tag = async (organizationId: number, name: string, normalizedName = name.toLowerCase()) => {
    const [row] = await db
      .insert(tags)
      .values({ organizationId, name, normalizedName, color: 'red' })
      .returning({ id: tags.id })
    if (!row) throw new Error('setup: tag not created')
    return row.id
  }

  test('AC-40: the normalized name is unique per workspace, and free in another one', async () => {
    await tag(a.organizationId, 'Urgent', 'urgent')
    const error = await failure(tag(a.organizationId, 'URGENT', 'urgent'))
    expect(isSqlState(error, '23505')).toBe(true)
    expect(typeof (await tag(b.organizationId, 'Urgent', 'urgent'))).toBe('number')
  })

  test('a tag applies to a record once (23505)', async () => {
    const recordId = await record(a.organizationId)
    const tagId = await tag(a.organizationId, 'once')
    await db.insert(recordTags).values({ organizationId: a.organizationId, recordId, tagId })
    const error = await failure(db.insert(recordTags).values({ organizationId: a.organizationId, recordId, tagId }))
    expect(isSqlState(error, '23505')).toBe(true)
  })

  test('a tag of another workspace, or a record of another workspace, is refused (23503)', async () => {
    const recordId = await record(a.organizationId)
    const foreignTag = await tag(b.organizationId, 'foreign-tag')
    const tagId = await tag(a.organizationId, 'own-tag')
    const foreignRecord = await record(b.organizationId)
    const withTag = await failure(
      db.insert(recordTags).values({ organizationId: a.organizationId, recordId, tagId: foreignTag }),
    )
    const withRecord = await failure(
      db.insert(recordTags).values({ organizationId: a.organizationId, recordId: foreignRecord, tagId }),
    )
    expect(isSqlState(withTag, '23503')).toBe(true)
    expect(isSqlState(withRecord, '23503')).toBe(true)
  })

  test('deleting the record or the tag deletes the application', async () => {
    const recordId = await record(a.organizationId)
    const t1 = await tag(a.organizationId, 'cascade-1')
    const t2 = await tag(a.organizationId, 'cascade-2')
    await db.insert(recordTags).values([
      { organizationId: a.organizationId, recordId, tagId: t1 },
      { organizationId: a.organizationId, recordId, tagId: t2 },
    ])
    await db.delete(tags).where(eq(tags.id, t1))
    expect(await db.select().from(recordTags).where(eq(recordTags.recordId, recordId))).toHaveLength(1)
    await db.delete(records).where(eq(records.id, recordId))
    expect(await db.select().from(recordTags).where(eq(recordTags.recordId, recordId))).toHaveLength(0)
  })
})

describe('saved_views table', () => {
  const view = (values: Partial<typeof savedViews.$inferInsert> = {}) => ({
    organizationId: a.organizationId,
    ownerUserId: a.ownerId,
    collection: 'task' as const,
    name: 'Open',
    configuration: { filters: {}, sort: null, layout: 'list' },
    ...values,
  })

  test('the name is unique per member and collection (23505), and free for another member or collection', async () => {
    await db.insert(savedViews).values(view())
    const error = await failure(db.insert(savedViews).values(view()))
    expect(isSqlState(error, '23505')).toBe(true)
    await db.insert(savedViews).values(view({ ownerUserId: a.memberId }))
    await db.insert(savedViews).values(view({ collection: 'note' }))
    expect(await db.select().from(savedViews).where(eq(savedViews.organizationId, a.organizationId))).toHaveLength(3)
  })

  test('the configuration round-trips', async () => {
    const configuration = { filters: { status: 'pending' }, sort: { field: 'dueAt', direction: 'asc' }, layout: 'list' }
    const [row] = await db
      .insert(savedViews)
      .values(view({ name: 'Round trip', configuration }))
      .returning()
    expect(row?.configuration).toEqual(configuration)
  })
})
