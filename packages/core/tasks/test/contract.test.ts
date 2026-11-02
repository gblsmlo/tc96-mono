import { describe, expect, test } from 'bun:test'
import {
  checklistItemBody,
  checklistItemPatchBody,
  checklistItemResponse,
  createTaskBody,
  taskResponse,
  updateTaskBody,
} from '../src/contract'
import {
  checklistItemInput,
  checklistItemPatchInput,
  createTaskInput,
  listTasksQuery,
  taskPriorities,
  taskStatuses,
  taskTypes,
  taskVisibilities,
  updateTaskInput,
} from '../src/contract/query'

const T0 = new Date('2026-11-01T10:00:00.000Z')
const before = (date: Date, seconds: number) => new Date(date.getTime() - seconds * 1000)

// The table-free input and the table-bound body are one rule: every case runs on both.
const creates = [
  ['input', (value: object) => createTaskInput.safeParse({ title: 'Call', ...value })],
  ['body', (value: object) => createTaskBody.safeParse({ title: 'Call', ...value })],
] as const
const updates = [
  ['input', (value: object) => updateTaskInput.safeParse(value)],
  ['body', (value: object) => updateTaskBody.safeParse(value)],
] as const

describe.each(creates)('recurrence (AC-23), create %s', (_name, create) => {
  test('C09: interval 0 refused, 1 accepted', () => {
    expect(create({ startAt: T0, recurrenceFrequency: 'weekly', recurrenceInterval: 0 }).success).toBe(false)
    expect(create({ startAt: T0, recurrenceFrequency: 'weekly', recurrenceInterval: 1 }).success).toBe(true)
  })

  test('C09: a recurrence without a start or a deadline is refused, with either accepted', () => {
    const recurrence = { recurrenceFrequency: 'daily', recurrenceInterval: 1 }
    expect(create(recurrence).success).toBe(false)
    expect(create({ ...recurrence, startAt: T0 }).success).toBe(true)
    expect(create({ ...recurrence, dueAt: T0 }).success).toBe(true)
  })

  test('C09: the end one second before the anchor is refused, equal accepted', () => {
    const recurrence = { recurrenceFrequency: 'daily', recurrenceInterval: 1, startAt: T0 }
    expect(create({ ...recurrence, recurrenceUntil: before(T0, 1) }).success).toBe(false)
    expect(create({ ...recurrence, recurrenceUntil: T0 }).success).toBe(true)
    const byDeadline = { recurrenceFrequency: 'daily', recurrenceInterval: 1, dueAt: T0 }
    expect(create({ ...byDeadline, recurrenceUntil: before(T0, 1) }).success).toBe(false)
    expect(create({ ...byDeadline, recurrenceUntil: T0 }).success).toBe(true)
  })
})

describe.each(creates)('reminders (AC-23), create %s', (_name, create) => {
  test('C10: offsets 0 and -5 refused, 1 accepted', () => {
    expect(create({ startAt: T0, reminderOffsetsMinutes: [0] }).success).toBe(false)
    expect(create({ startAt: T0, reminderOffsetsMinutes: [-5] }).success).toBe(false)
    expect(create({ startAt: T0, reminderOffsetsMinutes: [1] }).success).toBe(true)
  })

  test('C10: offsets without a start or a deadline are refused, with either accepted', () => {
    expect(create({ reminderOffsetsMinutes: [10] }).success).toBe(false)
    expect(create({ startAt: T0, reminderOffsetsMinutes: [10] }).success).toBe(true)
    expect(create({ dueAt: T0, reminderOffsetsMinutes: [10] }).success).toBe(true)
    expect(create({}).success).toBe(true)
  })
})

describe.each(creates)('dates (AC-23), create %s', (_name, create) => {
  test('C11: the end one second before the start is refused, equal accepted', () => {
    expect(create({ startAt: T0, endAt: before(T0, 1) }).success).toBe(false)
    expect(create({ startAt: T0, endAt: T0 }).success).toBe(true)
  })

  test('C11: all-day with a start only is accepted', () => {
    expect(create({ isAllDay: true, startAt: T0 }).success).toBe(true)
  })

  test('accepts an ISO instant with an offset, as a Date', () => {
    const result = create({ startAt: '2026-11-01T10:00:00Z' })
    expect(result.data?.startAt).toEqual(T0)
  })
})

describe.each(updates)('update (AC-23), %s', (_name, update) => {
  test('C11: end before start refused when both travel, equal accepted', () => {
    expect(update({ startAt: T0, endAt: before(T0, 1) }).success).toBe(false)
    expect(update({ startAt: T0, endAt: T0 }).success).toBe(true)
  })

  test('C09: the recurrence end before its anchor is refused when both travel', () => {
    expect(update({ dueAt: T0, recurrenceUntil: before(T0, 1) }).success).toBe(false)
    expect(update({ dueAt: T0, recurrenceUntil: T0 }).success).toBe(true)
  })

  test('C09: interval 0 refused', () => {
    expect(update({ recurrenceInterval: 0 }).success).toBe(false)
    expect(update({ recurrenceInterval: 1 }).success).toBe(true)
  })

  test('refuses an empty patch (DRZ-ZOD-06)', () => {
    expect(update({}).success).toBe(false)
  })

  test('refuses a key no client owns', () => {
    for (const key of ['organizationId', 'createdByUserId', 'completedAt', 'archivedAt', 'id']) {
      expect(update({ [key]: 1 }).success, key).toBe(false)
    }
  })
})

describe('no client domain (AC-52)', () => {
  // The vocabulary scan keeps the client terms out of the tree, so the test pins the whole list instead.
  test('a create takes the generic fields only, and refuses any other key', () => {
    const fields = [
      'assigneeUserId',
      'body',
      'dueAt',
      'endAt',
      'isAllDay',
      'priority',
      'recurrenceFrequency',
      'recurrenceInterval',
      'recurrenceUntil',
      'reminderOffsetsMinutes',
      'startAt',
      'status',
      'taskType',
      'title',
      'visibility',
    ]
    expect(Object.keys(createTaskInput.shape).sort()).toEqual(fields)
    expect(Object.keys(createTaskBody.shape).sort()).toEqual(fields)
    expect(createTaskInput.safeParse({ title: 'x', clientRecordId: 1 }).success).toBe(false)
    expect(createTaskBody.safeParse({ title: 'x', clientRecordId: 1 }).success).toBe(false)
  })
})

describe.each(creates)('type (AC-57), create %s', (_name, create) => {
  test.each([...taskTypes])('C169: accepts %p', (taskType) => {
    expect(create({ taskType }).data?.taskType).toBe(taskType)
  })

  test('C169: a create without a type parses to other', () => {
    expect(create({}).data?.taskType).toBe('other')
  })

  test.each(['hearing', 'whatsapp', ''])('C169: refuses %p', (taskType) => {
    expect(create({ taskType }).success).toBe(false)
  })
})

describe.each(creates)('status (AC-58), create %s', (_name, create) => {
  test.each([...taskStatuses])('C170: accepts %p', (status) => {
    expect(create({ status }).data?.status).toBe(status)
  })

  test('C170: refuses done', () => {
    expect(create({ status: 'done' }).success).toBe(false)
  })

  test('C170: a create without a status parses to pending', () => {
    expect(create({}).data?.status).toBe('pending')
  })

  test('the client cannot set completedAt: the server derives it from the status', () => {
    expect(create({ completedAt: T0 }).success).toBe(false)
  })
})

describe.each(creates)('priority (AC-59), create %s', (_name, create) => {
  test.each([...taskPriorities])('C171: accepts %p', (priority) => {
    expect(create({ priority }).data?.priority).toBe(priority)
  })

  test('C171: a create without a priority gives null', () => {
    expect(create({}).data?.priority).toBeNull()
  })

  test('C171: refuses critical', () => {
    expect(create({ priority: 'critical' }).success).toBe(false)
  })
})

describe.each(updates)('priority (AC-59), update %s', (_name, update) => {
  test('C171: null clears the priority, and an absent key stays absent', () => {
    expect(update({ priority: null }).data).toEqual({ priority: null })
    expect(update({ title: 'x' }).data).toEqual({ title: 'x' })
  })

  test('C171: refuses critical', () => {
    expect(update({ priority: 'critical' }).success).toBe(false)
  })
})

describe.each(creates)('visibility (AC-25), create %s', (_name, create) => {
  test('C172: a create without visibility parses to workspace', () => {
    expect(create({}).data?.visibility).toBe('workspace')
  })

  test.each([...taskVisibilities])('accepts %p', (visibility) => {
    expect(create({ visibility }).data?.visibility).toBe(visibility)
  })

  test('C172: refuses private', () => {
    expect(create({ visibility: 'private' }).success).toBe(false)
  })
})

describe('title and body', () => {
  test('trims the title and needs one character', () => {
    expect(createTaskInput.parse({ title: '  Call  ' }).title).toBe('Call')
    expect(createTaskInput.safeParse({ title: '  ' }).success).toBe(false)
    expect(createTaskBody.safeParse({ title: '' }).success).toBe(false)
  })

  test('the body takes rich text or null; the table-bound body refuses a non-Plate document', () => {
    const doc = [{ type: 'p', children: [{ text: 'hi' }] }]
    expect(createTaskBody.safeParse({ title: 'x', body: doc }).success).toBe(true)
    expect(createTaskBody.safeParse({ title: 'x', body: null }).success).toBe(true)
    expect(createTaskBody.safeParse({ title: 'x', body: [{ nothing: true }] }).success).toBe(false)
    expect(createTaskBody.safeParse({ title: 'x', body: 'plain' }).success).toBe(false)
  })
})

describe('response (C12)', () => {
  test('C12: the public fields of taskResponse are pinned', () => {
    expect(Object.keys(taskResponse.shape).sort()).toEqual(
      [
        'archivedAt',
        'assigneeUserId',
        'body',
        'completedAt',
        'createdAt',
        'createdByUserId',
        'dueAt',
        'endAt',
        'id',
        'isAllDay',
        'priority',
        'recurrenceFrequency',
        'recurrenceInterval',
        'recurrenceUntil',
        'reminderOffsetsMinutes',
        'startAt',
        'status',
        'taskType',
        'title',
        'updatedAt',
        'visibility',
      ].sort(),
    )
  })

  test('the checklist item response is pinned too', () => {
    expect(Object.keys(checklistItemResponse.shape).sort()).toEqual(
      ['completedAt', 'createdAt', 'id', 'position', 'taskId', 'title'].sort(),
    )
  })
})

describe('no delete door (AC-27)', () => {
  test('the contract exports no delete schema', async () => {
    const names = [...Object.keys(await import('../src/contract')), ...Object.keys(await import('../src/index'))]
    // A task is never removed; the checklist's own item door (AC-29) is the one removal.
    expect(names.filter((name) => /delete|remove/i.test(name) && name !== 'removeChecklistItem')).toEqual([])
  })
})

describe('checklist', () => {
  test.each([
    ['input', checklistItemInput],
    ['body', checklistItemBody],
  ])('the %s needs a trimmed title and refuses a position', (_name, schema) => {
    expect(schema.parse({ title: ' Step ' })).toEqual({ title: 'Step' })
    expect(schema.safeParse({ title: ' ' }).success).toBe(false)
    expect(schema.safeParse({ title: 'x', position: 1 }).success).toBe(false)
    expect(schema.safeParse({ title: 'x', taskId: 1 }).success).toBe(false)
  })

  test.each([
    ['input', checklistItemPatchInput],
    ['patch', checklistItemPatchBody],
  ])('the %s takes title or completed, and refuses {}', (_name, schema) => {
    expect(schema.safeParse({ completed: true }).success).toBe(true)
    expect(schema.safeParse({ title: 'x' }).success).toBe(true)
    expect(schema.safeParse({}).success).toBe(false)
    expect(schema.safeParse({ completedAt: T0 }).success).toBe(false)
  })
})

describe('list query', () => {
  test('defaults to excluding archived tasks, and coerces the strings of a query string', () => {
    expect(listTasksQuery.parse({})).toMatchObject({ archived: 'exclude', limit: 25, offset: 0 })
    expect(listTasksQuery.parse({ tag: '3', limit: '10', offset: '5', archived: 'only' })).toMatchObject({
      tag: 3,
      limit: 10,
      offset: 5,
      archived: 'only',
    })
    expect(listTasksQuery.safeParse({ archived: 'deleted' }).success).toBe(false)
    expect(listTasksQuery.safeParse({ status: 'done' }).success).toBe(false)
  })
})
