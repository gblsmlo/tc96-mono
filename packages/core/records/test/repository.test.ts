import { beforeAll, describe, expect, test } from 'bun:test'
import { recordLinks, recordTags, records, tags, tasks } from '@tc96/database/schemas'
import { createTestDb, seedWorkspaces } from '@tc96/database/testing'
import { eq } from 'drizzle-orm'
import { createRecord, deleteRecord } from '../src'

// The registry's writes on an in-memory PostgreSQL: the cascades are the database's, so they are tested as it runs them.

type Db = Awaited<ReturnType<typeof createTestDb>>
type Workspace = Awaited<ReturnType<typeof seedWorkspaces>>['a']
let db: Db
let a: Workspace
let b: Workspace

beforeAll(async () => {
  db = await createTestDb()
  ;({ a, b } = await seedWorkspaces(db))
})

const scopeA = () => ({ organizationId: a.organizationId, userId: a.ownerId })

// A task the way a domain repository writes it: the record and the domain row in one transaction.
async function createTask(title = 'T') {
  return db.transaction(async (tx) => {
    const id = await createRecord(tx, scopeA(), 'task')
    await tx.insert(tasks).values({ id, organizationId: a.organizationId, title, createdByUserId: a.ownerId })
    return id
  })
}

describe('createRecord', () => {
  test('writes a records row of the type, in the scope workspace, and answers its id', async () => {
    const id = await db.transaction((tx) => createRecord(tx, scopeA(), 'note'))
    const [row] = await db.select().from(records).where(eq(records.id, id))
    expect(row).toEqual({ id, type: 'note', organizationId: a.organizationId })
  })

  test('a transaction that rolls back leaves no records row', async () => {
    let id = 0
    await db
      .transaction(async (tx) => {
        id = await createRecord(tx, scopeA(), 'task')
        tx.rollback()
      })
      .catch(() => undefined)
    expect(id).toBeGreaterThan(0)
    expect(await db.select().from(records).where(eq(records.id, id))).toHaveLength(0)
  })
})

describe('deleteRecord', () => {
  test('I09: a task leaves neither its records row nor its tasks row', async () => {
    const id = await createTask()
    expect(await deleteRecord(db, scopeA(), { type: 'task', id })).toBe(true)
    expect(await db.select().from(records).where(eq(records.id, id))).toHaveLength(0)
    expect(await db.select().from(tasks).where(eq(tasks.id, id))).toHaveLength(0)
  })

  // I08 (the trail stays) lives in @tc96/activity's tests: only that package may touch the activity table.
  test('its tag applications and links go with it, and the other end stays', async () => {
    const id = await createTask()
    const other = await createTask('Other')
    const [tag] = await db
      .insert(tags)
      .values({ organizationId: a.organizationId, name: 'Urgent', normalizedName: 'urgent', color: 'red' })
      .returning({ id: tags.id })
    await db.insert(recordTags).values({ organizationId: a.organizationId, recordId: id, tagId: tag!.id })
    await db.insert(recordLinks).values({ organizationId: a.organizationId, fromRecordId: id, toRecordId: other })

    expect(await deleteRecord(db, scopeA(), { type: 'task', id })).toBe(true)

    expect(await db.select().from(recordTags).where(eq(recordTags.recordId, id))).toHaveLength(0)
    expect(await db.select().from(recordLinks).where(eq(recordLinks.fromRecordId, id))).toHaveLength(0)
    expect(await db.select().from(records).where(eq(records.id, other))).toHaveLength(1)
  })

  test("another workspace's record, a wrong type and a missing id are 'not-found' and delete nothing", async () => {
    const id = await createTask()
    const scopeB = { organizationId: b.organizationId, userId: b.ownerId }
    expect(await deleteRecord(db, scopeB, { type: 'task', id })).toBe('not-found')
    expect(await deleteRecord(db, scopeA(), { type: 'note', id })).toBe('not-found')
    expect(await deleteRecord(db, scopeA(), { type: 'task', id: 999_999 })).toBe('not-found')
    expect(await db.select().from(tasks).where(eq(tasks.id, id))).toHaveLength(1)
  })
})
