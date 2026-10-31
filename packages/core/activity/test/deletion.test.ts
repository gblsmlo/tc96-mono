import { beforeAll, describe, expect, test } from 'bun:test'
import { recordLinks, recordTags, records, tags, tasks } from '@tc96/database/schemas'
import { createTestDb, seedWorkspaces } from '@tc96/database/testing'
import { createRecord, deleteRecord } from '@tc96/records'
import { eq } from 'drizzle-orm'
import { listActivityOfDeleted, recordActivity } from '../src'

type Db = Awaited<ReturnType<typeof createTestDb>>
let db: Db
let scope: { organizationId: number; userId: number }

beforeAll(async () => {
  db = await createTestDb()
  const { a } = await seedWorkspaces(db)
  scope = { organizationId: a.organizationId, userId: a.ownerId }
})

const createTask = (title: string) =>
  db.transaction(async (tx) => {
    const id = await createRecord(tx, scope, 'task')
    await tx.insert(tasks).values({ id, organizationId: scope.organizationId, title, createdByUserId: scope.userId })
    return id
  })

describe('deleting a record keeps its trail', () => {
  test('I08: tag applications and links end at 0, and the two activity rows are unchanged', async () => {
    const id = await createTask('T')
    const other = await createTask('Other')
    const [tag] = await db
      .insert(tags)
      .values({ organizationId: scope.organizationId, name: 'Urgent', normalizedName: 'urgent', color: 'red' })
      .returning({ id: tags.id })
    await db.insert(recordTags).values({ organizationId: scope.organizationId, recordId: id, tagId: tag!.id })
    await db.insert(recordLinks).values({ organizationId: scope.organizationId, fromRecordId: id, toRecordId: other })
    const ref = { type: 'task' as const, id }
    await recordActivity(db, scope, { record: ref, action: 'created' })
    await recordActivity(db, scope, {
      record: ref,
      action: 'updated',
      changes: [{ field: 'title', from: 'T', to: 'U' }],
    })
    const before = await listActivityOfDeleted(db, scope, ref)

    expect(await deleteRecord(db, scope, ref)).toBe(true)

    expect(await db.select().from(recordTags).where(eq(recordTags.recordId, id))).toHaveLength(0)
    expect(await db.select().from(recordLinks).where(eq(recordLinks.fromRecordId, id))).toHaveLength(0)
    expect(await db.select().from(records).where(eq(records.id, id))).toHaveLength(0)
    const after = await listActivityOfDeleted(db, scope, ref)
    expect(after).toHaveLength(2)
    expect(after).toEqual(before)
  })
})
