import { beforeAll, describe, expect, test } from 'bun:test'
import { records, taskChecklistItems, tasks } from '@tc96/database/schemas'
import { createTestDb, seedWorkspaces } from '@tc96/database/testing'
import { isSqlState } from '@tc96/shared'
import { eq } from 'drizzle-orm'

// The tables hold what the contract states, so a write that skips the contract still cannot store a bad task.

type Db = Awaited<ReturnType<typeof createTestDb>>
let db: Db
let a: { organizationId: number; ownerId: number }
let b: { organizationId: number }

beforeAll(async () => {
  db = await createTestDb()
  ;({ a, b } = await seedWorkspaces(db))
})

// A new record of the workspace, and the values of the task that goes on it.
async function task(organizationId: number, values: Partial<typeof tasks.$inferInsert> = {}) {
  const [record] = await db.insert(records).values({ type: 'task', organizationId }).returning({ id: records.id })
  if (!record) throw new Error('setup: record not created')
  return { id: record.id, organizationId, title: 'T', createdByUserId: a.ownerId, ...values }
}

// The SQLSTATE a write fails with, as a value: a Drizzle query is a thenable, not a promise.
async function failsWith(query: PromiseLike<unknown>, code: '23503' | '23514') {
  const error = await Promise.resolve(query).then(
    () => null,
    (caught: unknown) => caught,
  )
  expect(error, 'the write should have failed').not.toBeNull()
  expect(isSqlState(error, code)).toBe(true)
}

const T0 = new Date('2026-11-01T10:00:00.000Z')

describe('tasks table', () => {
  test('defaults: pending, other, workspace, no priority, no reminders', async () => {
    const [row] = await db
      .insert(tasks)
      .values(await task(a.organizationId))
      .returning()
    expect(row).toMatchObject({
      status: 'pending',
      taskType: 'other',
      visibility: 'workspace',
      priority: null,
      isAllDay: false,
      reminderOffsetsMinutes: [],
    })
  })

  test('a task of another workspace than its record is refused (23503)', async () => {
    const values = await task(a.organizationId)
    await failsWith(db.insert(tasks).values({ ...values, organizationId: b.organizationId }), '23503')
  })

  test.each([
    ['completed without completedAt', { status: 'completed' as const }],
    ['completedAt without completed', { completedAt: T0 }],
    ['end before start', { startAt: T0, endAt: new Date(T0.getTime() - 1000) }],
    ['interval 0', { startAt: T0, recurrenceFrequency: 'daily' as const, recurrenceInterval: 0 }],
    ['recurrence without an anchor', { recurrenceFrequency: 'daily' as const, recurrenceInterval: 1 }],
    [
      'recurrence ending before the anchor',
      { startAt: T0, recurrenceFrequency: 'daily' as const, recurrenceUntil: new Date(T0.getTime() - 1000) },
    ],
    ['reminder 0', { startAt: T0, reminderOffsetsMinutes: [0] }],
    ['reminders without an anchor', { reminderOffsetsMinutes: [5] }],
  ])('refuses %s (23514)', async (_name, values) => {
    await failsWith(db.insert(tasks).values(await task(a.organizationId, values)), '23514')
  })

  test('accepts a completed task with its completedAt', async () => {
    await db.insert(tasks).values(await task(a.organizationId, { status: 'completed', completedAt: T0 }))
  })

  test('deleting the record removes the task and its checklist', async () => {
    const values = await task(a.organizationId)
    await db.insert(tasks).values(values)
    await db.insert(taskChecklistItems).values({ taskId: values.id, organizationId: a.organizationId, title: 'Step' })
    await db.delete(records).where(eq(records.id, values.id))
    expect(await db.select().from(tasks).where(eq(tasks.id, values.id))).toEqual([])
    expect(await db.select().from(taskChecklistItems).where(eq(taskChecklistItems.taskId, values.id))).toEqual([])
  })

  test('a checklist item position cannot be negative (23514)', async () => {
    const values = await task(a.organizationId)
    await db.insert(tasks).values(values)
    await failsWith(
      db
        .insert(taskChecklistItems)
        .values({ taskId: values.id, organizationId: a.organizationId, title: 'x', position: -1 }),
      '23514',
    )
  })

  test('a checklist item needs the workspace of its task (I02, composite FK, 23503)', async () => {
    const values = await task(a.organizationId)
    await db.insert(tasks).values(values)
    await failsWith(
      db.insert(taskChecklistItems).values({ taskId: values.id, organizationId: b.organizationId, title: 'x' }),
      '23503',
    )
    const [row] = await db
      .insert(taskChecklistItems)
      .values({ taskId: values.id, organizationId: a.organizationId, title: 'x' })
      .returning()
    expect(row?.organizationId).toBe(a.organizationId)
  })
})
