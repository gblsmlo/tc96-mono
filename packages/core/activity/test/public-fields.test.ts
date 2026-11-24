import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { createTestDb } from '@tc96/database/testing'
import { activityEventResponse, listActivity, recordActivity } from '../src'
import { createOrganization, createUser } from './helpers'

// What leaves the package is decided by activityEventResponse, never by the row. A new column fails the first test
// until someone decides whether it is public.

let db: Awaited<ReturnType<typeof createTestDb>>
beforeAll(async () => {
  db = await createTestDb()
})
afterAll(() => db.$client.close())

const fields = Object.keys(activityEventResponse.shape).sort()

describe('what an activity event shows', () => {
  test('activityEventResponse lists exactly the columns decided to be public', () => {
    expect(fields).toEqual(['action', 'actor', 'actorType', 'changes', 'entityId', 'entityType', 'id', 'occurredAt'])
  })

  test('listActivity returns only the public fields', async () => {
    const actorUserId = await createUser(db)
    const organizationId = await createOrganization(db, 'fields')
    const record = { organizationId, entityType: 'task', entityId: 1 } as const
    await recordActivity(db, { ...record, actorUserId, action: 'task.created' })
    const [event] = (await listActivity(db, { ...record, limit: 1 })).items
    expect(Object.keys(event ?? {}).sort()).toEqual(fields)
    expect(activityEventResponse.parse(event)).toEqual(event as never)
  })
})
