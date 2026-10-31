import { beforeAll, describe, expect, test } from 'bun:test'
import { activityEvents, documents, notes, records, tasks } from '@tc96/database/schemas'
import { createTestDb, seedWorkspaces } from '@tc96/database/testing'
import { count, eq } from 'drizzle-orm'
import { listActivity, listActivityOfDeleted, recordActivity } from '../src'

type Db = Awaited<ReturnType<typeof createTestDb>>
type Workspace = Awaited<ReturnType<typeof seedWorkspaces>>['a']
let db: Db
let a: Workspace
let b: Workspace

beforeAll(async () => {
  db = await createTestDb()
  ;({ a, b } = await seedWorkspaces(db))
})

const scopeA = (userId = a.ownerId) => ({ organizationId: a.organizationId, userId })
const scopeB = () => ({ organizationId: b.organizationId, userId: b.ownerId })
const everyone = (ids: number[]) => Promise.resolve(new Set(ids))
const nobody = () => Promise.resolve(new Set<number>())

async function newTask(organizationId: number, createdByUserId: number) {
  const [record] = await db.insert(records).values({ type: 'task', organizationId }).returning({ id: records.id })
  await db.insert(tasks).values({ id: record!.id, organizationId, title: 'T', createdByUserId })
  return record!.id
}

async function newNote(organizationId: number, ownerUserId: number) {
  const [record] = await db.insert(records).values({ type: 'note', organizationId }).returning({ id: records.id })
  await db.insert(notes).values({ id: record!.id, organizationId, ownerUserId, title: 'N', body: [] })
  return record!.id
}

const total = async () => (await db.select({ n: count() }).from(activityEvents))[0]!.n

describe('listActivity', () => {
  test('C37: three events list newest first, each with its actor name and instant', async () => {
    const id = await newTask(a.organizationId, a.ownerId)
    const ref = { type: 'task' as const, id }
    await recordActivity(db, scopeA(a.ownerId), { record: ref, action: 'created' })
    await recordActivity(db, scopeA(a.adminId), {
      record: ref,
      action: 'updated',
      changes: [{ field: 'title', from: 'T', to: 'U' }],
    })
    await recordActivity(db, scopeA(a.memberId), { record: ref, action: 'archived' })

    const events = await listActivity(db, scopeA(), ref, { readable: everyone })
    if (events === 'not-found') throw new Error('expected the trail')
    expect(events.map((event) => event.action)).toEqual(['archived', 'updated', 'created'])
    expect(events.map((event) => event.actor?.name)).toEqual([
      `member of ${a.slug}`,
      `admin of ${a.slug}`,
      `owner of ${a.slug}`,
    ])
    expect(events.map((event) => event.actor?.id)).toEqual([a.memberId, a.adminId, a.ownerId])
    for (const event of events) expect(event.at).toBeInstanceOf(Date)
    expect(events[1]?.changes).toEqual([{ field: 'title', from: 'T', to: 'U' }])
    expect(events[0]?.changes).toEqual([])
    expect(events[0]?.documentName).toBeNull()
  })

  test('C37: an event with a document name returns it', async () => {
    const id = await newNote(a.organizationId, a.ownerId)
    const ref = { type: 'note' as const, id }
    await recordActivity(db, scopeA(), { record: ref, action: 'document_attached', documentName: 'Minutes.pdf' })
    const events = await listActivity(db, scopeA(), ref, { readable: everyone })
    expect(events).toMatchObject([{ action: 'document_attached', documentName: 'Minutes.pdf' }])
  })

  test("C38: another workspace's record is 'not-found'", async () => {
    const id = await newTask(b.organizationId, b.ownerId)
    const ref = { type: 'task' as const, id }
    await recordActivity(db, scopeB(), { record: ref, action: 'created' })
    expect(await listActivity(db, scopeA(), ref, { readable: everyone })).toBe('not-found')
    expect(await listActivity(db, scopeB(), ref, { readable: everyone })).toHaveLength(1)
  })

  test("C38: a document ref is 'not-found', even with a row in its target's trail", async () => {
    const target = await newTask(a.organizationId, a.ownerId)
    const [record] = await db
      .insert(records)
      .values({ type: 'document', organizationId: a.organizationId })
      .returning({ id: records.id })
    await db.insert(documents).values({
      id: record!.id,
      organizationId: a.organizationId,
      targetRecordId: target,
      kind: 'link',
      status: 'available',
      name: 'Doc',
      url: 'https://example.com',
      createdByUserId: a.ownerId,
      confirmedAt: new Date(),
    })
    expect(await listActivity(db, scopeA(), { type: 'document', id: record!.id }, { readable: everyone })).toBe(
      'not-found',
    )
  })

  test("a record the caller cannot read, a wrong type and a missing id are 'not-found'", async () => {
    const id = await newTask(a.organizationId, a.ownerId)
    await recordActivity(db, scopeA(), { record: { type: 'task', id }, action: 'created' })
    expect(await listActivity(db, scopeA(), { type: 'task', id }, { readable: nobody })).toBe('not-found')
    expect(await listActivity(db, scopeA(), { type: 'note', id }, { readable: everyone })).toBe('not-found')
    expect(await listActivity(db, scopeA(), { type: 'task', id: 999_999 }, { readable: everyone })).toBe('not-found')
  })

  test('the adapter is asked about the record only', async () => {
    const id = await newTask(a.organizationId, a.ownerId)
    const asked: number[][] = []
    await listActivity(
      db,
      scopeA(),
      { type: 'task', id },
      {
        readable: (ids) => {
          asked.push(ids)
          return everyone(ids)
        },
      },
    )
    expect(asked).toEqual([[id]])
  })
})

describe('recordActivity', () => {
  test('I57: a nonexistent record id throws and inserts no row', async () => {
    const before = await total()
    await expect(
      recordActivity(db, scopeA(), { record: { type: 'task', id: 999_999 }, action: 'created' }),
    ).rejects.toThrow()
    expect(await total()).toBe(before)
  })

  test("I57: a record of workspace B under A's scope throws and inserts no row", async () => {
    const id = await newTask(b.organizationId, b.ownerId)
    const before = await total()
    await expect(recordActivity(db, scopeA(), { record: { type: 'task', id }, action: 'updated' })).rejects.toThrow()
    expect(await total()).toBe(before)
  })

  test('a document record with no documents row yet (inside its own insert) is no subject', async () => {
    const [record] = await db
      .insert(records)
      .values({ type: 'document', organizationId: a.organizationId })
      .returning({ id: records.id })
    const ref = { type: 'document' as const, id: record!.id }
    const before = await total()
    await expect(recordActivity(db, scopeA(), { record: ref, action: 'created' })).rejects.toThrow()
    expect(await total()).toBe(before)
    expect(await listActivity(db, scopeA(), ref, { readable: everyone })).toBe('not-found')
  })

  test('a right id with the wrong type, and a document, throw and insert no row', async () => {
    const id = await newTask(a.organizationId, a.ownerId)
    const target = id
    const [record] = await db
      .insert(records)
      .values({ type: 'document', organizationId: a.organizationId })
      .returning({ id: records.id })
    await db.insert(documents).values({
      id: record!.id,
      organizationId: a.organizationId,
      targetRecordId: target,
      kind: 'link',
      status: 'available',
      name: 'Doc',
      url: 'https://example.com',
      createdByUserId: a.ownerId,
      confirmedAt: new Date(),
    })
    const before = await total()
    await expect(recordActivity(db, scopeA(), { record: { type: 'note', id }, action: 'created' })).rejects.toThrow()
    await expect(
      recordActivity(db, scopeA(), { record: { type: 'document', id: record!.id }, action: 'created' }),
    ).rejects.toThrow()
    expect(await total()).toBe(before)
  })

  test('inside a transaction that rolls back, the event goes with it', async () => {
    const id = await newTask(a.organizationId, a.ownerId)
    await db
      .transaction(async (tx) => {
        await recordActivity(tx, scopeA(), { record: { type: 'task', id }, action: 'created' })
        tx.rollback()
      })
      .catch(() => undefined)
    expect(await db.select().from(activityEvents).where(eq(activityEvents.recordId, id))).toHaveLength(0)
  })
})

describe('the trail outlives its record', () => {
  test('listActivityOfDeleted answers the rows of a note whose records row is gone, in its workspace only', async () => {
    const id = await newNote(a.organizationId, a.ownerId)
    const ref = { type: 'note' as const, id }
    await recordActivity(db, scopeA(), { record: ref, action: 'created' })
    await recordActivity(db, scopeA(), { record: ref, action: 'deleted' })
    await db.delete(records).where(eq(records.id, id))

    expect(await listActivity(db, scopeA(), ref, { readable: everyone })).toBe('not-found')
    const events = await listActivityOfDeleted(db, scopeA(), ref)
    expect(events.map((event) => event.action)).toEqual(['deleted', 'created'])
    expect(await listActivityOfDeleted(db, scopeB(), ref)).toEqual([])
  })
})
