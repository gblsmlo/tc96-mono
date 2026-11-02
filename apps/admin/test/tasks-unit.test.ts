import { describe, expect, test } from 'bun:test'
import {
  taskKeys,
  taskQueries,
  isTaskOverdue,
  tasksSearchSchema,
  parseTaskId,
  taskCapabilities,
} from '../src/features/tasks'
import { listTasksQuery } from '@tc96/tasks/contract/query'
import {
  changedFields,
  DEFAULT_TASK_FORM_VALUES,
  fromDateInput,
  parseReminders,
  reformatDateInput,
  taskFormResolver,
  toDateInput,
  toFormValues,
  toTaskCandidate,
} from '../src/features/tasks/lib/task-form'
import { makeTask, ME, OTHER } from './tasks-fixtures'

describe('isTaskOverdue (C145, AC-28, AC-58)', () => {
  const now = new Date('2026-11-02T12:00:00Z')

  test('a deadline 1 ms ago on a pending task is overdue', () => {
    expect(isTaskOverdue({ dueAt: new Date(now.getTime() - 1), status: 'pending' }, now)).toBe(true)
  })

  test('a deadline of now is not overdue yet', () => {
    expect(isTaskOverdue({ dueAt: now, status: 'pending' }, now)).toBe(false)
  })

  test.each(['completed', 'canceled'] as const)('a %s task is never overdue', (status) => {
    expect(isTaskOverdue({ dueAt: new Date(now.getTime() - 86_400_000), status }, now)).toBe(false)
  })

  test('in progress counts, like pending', () => {
    expect(isTaskOverdue({ dueAt: new Date(now.getTime() - 1), status: 'in_progress' }, now)).toBe(true)
  })

  test('a start that passed with no deadline is not overdue', () => {
    const task = makeTask({ startAt: new Date(now.getTime() - 86_400_000), dueAt: null })
    expect(isTaskOverdue(task, now)).toBe(false)
  })

  test('reads a deadline that arrived as an ISO string', () => {
    const dueAt = new Date(now.getTime() - 1).toISOString() as unknown as Date
    expect(isTaskOverdue({ dueAt, status: 'pending' }, now)).toBe(true)
  })

  test('defaults to the current time', () => {
    expect(isTaskOverdue({ dueAt: new Date(Date.now() - 60_000), status: 'pending' })).toBe(true)
    expect(isTaskOverdue({ dueAt: new Date(Date.now() + 60_000), status: 'pending' })).toBe(false)
  })
})

describe('cache keys (I37)', () => {
  test('every key is rooted tasks and holds the whole input of its server function', () => {
    const query = listTasksQuery.parse({ archived: 'all', status: 'pending', offset: 25 })
    expect(taskKeys.list(query)).toEqual(['tasks', 'list', query])
    expect(taskKeys.detail(7)).toEqual(['tasks', 'detail', 7])
    expect(taskKeys.checklist(7)).toEqual(['tasks', 'checklist', 7])
    expect([...taskQueries.list(query).queryKey]).toEqual([...taskKeys.list(query)])
    expect([...taskQueries.detail(7).queryKey]).toEqual([...taskKeys.detail(7)])
    expect([...taskQueries.checklist(7).queryKey]).toEqual([...taskKeys.checklist(7)])
    expect([...taskQueries.members().queryKey]).toEqual([...taskKeys.members()])
  })

  test('two different queries do not share a key, and none carries a slug or an organization', () => {
    const a = taskKeys.list(listTasksQuery.parse({}))
    const b = taskKeys.list(listTasksQuery.parse({ archived: 'all' }))
    expect(a).not.toEqual(b)
    for (const key of [a, b, taskKeys.detail(1), taskKeys.checklist(1), taskKeys.members()]) {
      expect(JSON.stringify(key)).not.toMatch(/slug|organization/i)
    }
  })

  test('the lists prefix covers every list, and the detail prefix every detail', () => {
    expect(taskKeys.list(listTasksQuery.parse({})).slice(0, 2)).toEqual([...taskKeys.lists()])
    expect(taskKeys.detail(3).slice(0, 2)).toEqual([...taskKeys.details()])
  })
})

describe('tasks search params', () => {
  test('an absent value takes the contract default', () => {
    expect(tasksSearchSchema.parse({})).toMatchObject({ archived: 'exclude', limit: 25, offset: 0 })
  })

  test('an invalid value falls back instead of failing', () => {
    expect(tasksSearchSchema.parse({ archived: 'maybe', limit: 'x', offset: -3, status: 'nope' })).toMatchObject({
      archived: 'exclude',
      limit: 25,
      offset: 0,
      status: undefined,
    })
  })

  test('a valid value is kept, and the id of a task must be a positive integer', () => {
    expect(tasksSearchSchema.parse({ archived: 'all', status: 'completed', offset: '50' })).toMatchObject({
      archived: 'all',
      status: 'completed',
      offset: 50,
    })
    expect([parseTaskId('12'), parseTaskId('0'), parseTaskId('abc'), parseTaskId('1.5')]).toEqual([
      12,
      null,
      null,
      null,
    ])
  })
})

describe('capabilities (AC-25, AC-26, AC-29)', () => {
  test('creator and assignee edit, only the creator owns the creator-only fields, others read', () => {
    const task = { createdByUserId: ME, assigneeUserId: OTHER }
    expect(taskCapabilities(task, ME)).toEqual({ isCreator: true, canEdit: true })
    expect(taskCapabilities(task, OTHER)).toEqual({ isCreator: false, canEdit: true })
    expect(taskCapabilities(task, 99)).toEqual({ isCreator: false, canEdit: false })
  })
})

describe('the task form', () => {
  test('dates round-trip through the inputs in local time', () => {
    const moment = new Date(2026, 10, 12, 17, 30)
    expect(toDateInput(moment, false)).toBe('2026-11-12T17:30')
    expect(toDateInput(moment, true)).toBe('2026-11-12')
    expect(fromDateInput('2026-11-12T17:30', false)?.getTime()).toBe(moment.getTime())
    expect(fromDateInput('2026-11-12', true)?.getTime()).toBe(new Date(2026, 10, 12).getTime())
    expect(fromDateInput('  ', false)).toBeNull()
    expect(reformatDateInput('2026-11-12T17:30', true)).toBe('2026-11-12')
    expect(reformatDateInput('2026-11-12', false)).toBe('2026-11-12T00:00')
    expect(reformatDateInput('', true)).toBe('')
  })

  test('reminders are whole numbers split by commas, spaces or semicolons', () => {
    expect(parseReminders('15, 60;120 5')).toEqual([15, 60, 120, 5])
    expect(parseReminders('')).toEqual([])
    expect(parseReminders('abc')[0]).toBeNaN()
  })

  test('the stored task is the form, and an untouched form changes nothing', () => {
    const task = makeTask({
      assigneeUserId: OTHER,
      reminderOffsetsMinutes: [15, 60],
      recurrenceFrequency: 'weekly',
      recurrenceInterval: 2,
      dueAt: new Date(2026, 10, 12, 17, 30),
      body: [
        { type: 'p', children: [{ text: 'Linha 1' }] },
        { type: 'p', children: [{ text: 'Linha 2', bold: true }] },
      ],
    })
    const values = toFormValues(task)
    expect(values).toMatchObject({
      assigneeUserId: String(OTHER),
      reminders: '15, 60',
      description: 'Linha 1\nLinha 2',
    })
    expect(changedFields(values, values, true)).toEqual({})
  })

  test('only the changed fields are sent, and a non-creator never sends the creator-only ones', () => {
    const stored = toFormValues(makeTask())
    const edited = { ...stored, title: 'Outro', visibility: 'restricted' as const, assigneeUserId: String(OTHER) }
    expect(changedFields(stored, edited, true)).toEqual({
      title: 'Outro',
      visibility: 'restricted',
      assigneeUserId: OTHER,
    })
    expect(changedFields(stored, edited, false)).toEqual({ title: 'Outro' })
  })

  test('clearing a field sends null, and no frequency drops the interval and the end', () => {
    const stored = toFormValues(
      makeTask({
        priority: 'high',
        recurrenceFrequency: 'daily',
        recurrenceInterval: 3,
        dueAt: new Date(2026, 10, 12),
      }),
    )
    const cleared = { ...stored, priority: '' as const, recurrenceFrequency: '' as const }
    expect(changedFields(stored, cleared, true)).toEqual({
      priority: null,
      recurrenceFrequency: null,
      recurrenceInterval: null,
    })
  })

  test('a frequency with no interval repeats every 1', () => {
    const values = {
      ...DEFAULT_TASK_FORM_VALUES,
      title: 'x',
      dueAt: '2026-11-12T10:00',
      recurrenceFrequency: 'daily' as const,
    }
    expect(toTaskCandidate(values).recurrenceInterval).toBe(1)
  })

  test('the resolver answers each refusal on its field, in pt-BR, with the contract deciding', async () => {
    const run = async (fields: Partial<typeof DEFAULT_TASK_FORM_VALUES>) =>
      (await taskFormResolver({ ...DEFAULT_TASK_FORM_VALUES, title: 'Tarefa', ...fields }, undefined, {} as never))
        .errors
    expect(await run({})).toEqual({})
    expect((await run({ title: '   ' })).title?.message).toBe('Informe um título.')
    expect((await run({ startAt: '2026-11-12T10:00', endAt: '2026-11-12T09:00' })).endAt?.message).toBe(
      'O fim não pode ser antes do início.',
    )
    expect((await run({ reminders: '15' })).reminders?.message).toBe(
      'Os lembretes precisam de um início ou de um prazo.',
    )
    expect((await run({ dueAt: '2026-11-12T10:00', reminders: 'abc' })).reminders?.message).toBe(
      'Informe os minutos antes, separados por vírgula (por exemplo 15, 60).',
    )
    expect((await run({ recurrenceFrequency: 'weekly' })).recurrenceFrequency?.message).toBe(
      'A repetição precisa de um início ou de um prazo.',
    )
    expect(
      (await run({ dueAt: '2026-11-12T10:00', recurrenceFrequency: 'weekly', recurrenceInterval: '0' }))
        .recurrenceInterval?.message,
    ).toBe('Informe um intervalo de 1 ou mais.')
  })
})
