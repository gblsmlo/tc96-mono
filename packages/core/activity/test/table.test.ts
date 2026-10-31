import { beforeAll, describe, expect, test } from 'bun:test'
import { activityEvents, records } from '@tc96/database/schemas'
import { createTestDb, seedWorkspaces } from '@tc96/database/testing'
import { eq } from 'drizzle-orm'

type Db = Awaited<ReturnType<typeof createTestDb>>
let db: Db
let a: { organizationId: number; ownerId: number }

beforeAll(async () => {
  db = await createTestDb()
  ;({ a } = await seedWorkspaces(db))
})

describe('activity_events table', () => {
  test('the trail outlives its record: deleting the subject keeps the event (AC-62)', async () => {
    const [record] = await db.insert(records).values({ type: 'note', organizationId: a.organizationId }).returning()
    const [event] = await db
      .insert(activityEvents)
      .values({
        organizationId: a.organizationId,
        recordType: 'note',
        recordId: record!.id,
        actorType: 'user',
        actorUserId: a.ownerId,
        action: 'created',
      })
      .returning()
    await db.delete(records).where(eq(records.id, record!.id))
    expect(await db.select().from(activityEvents).where(eq(activityEvents.id, event!.id))).toHaveLength(1)
  })

  test('changes default to an empty list, `at` to now, and a document event keeps its name', async () => {
    const [event] = await db
      .insert(activityEvents)
      .values({
        organizationId: a.organizationId,
        recordType: 'note',
        recordId: 999,
        actorType: 'system',
        action: 'document_removed',
        documentName: 'Minutes.pdf',
      })
      .returning()
    expect(event).toMatchObject({ changes: [], actorUserId: null, documentName: 'Minutes.pdf' })
    expect(event?.at).toBeInstanceOf(Date)
  })

  test('the workspace key is a real FK', async () => {
    const error = await Promise.resolve(
      db
        .insert(activityEvents)
        .values({ organizationId: 99999, recordType: 'note', recordId: 1, actorType: 'system', action: 'created' }),
    ).then(
      () => null,
      (caught: unknown) => caught,
    )
    expect(error).not.toBeNull()
  })
})
