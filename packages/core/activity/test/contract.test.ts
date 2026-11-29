import { describe, expect, test } from 'bun:test'
import { activityChange, listActivityQuery, recordActivityInput } from '../src'

// The contract on its own, no database: what each schema accepts and refuses.

const event = { organizationId: 1, entityType: 'task', entityId: 1, actorUserId: 7, action: 'task.updated' } as const

describe('recordActivityInput', () => {
  test('defaults to no changes', () => {
    expect(recordActivityInput.parse(event)).toEqual({ ...event, changes: [] })
  })

  test('takes a null actor as the system', () => {
    expect(recordActivityInput.parse({ ...event, actorUserId: null }).actorUserId).toBeNull()
  })

  test('takes any snake_case entity type, since each domain names its own records', () => {
    expect(recordActivityInput.parse({ ...event, entityType: 'invoice_line' }).entityType).toBe('invoice_line')
  })

  test('refuses a missing organization, a bad action or entity type, and a field the caller may not set', () => {
    const { organizationId: _, ...withoutOrganization } = event
    expect(recordActivityInput.safeParse(withoutOrganization).success).toBe(false)
    for (const action of ['updated', 'Task.updated', 'task.', 'task.updated.twice']) {
      expect(recordActivityInput.safeParse({ ...event, action }).success, action).toBe(false)
    }
    for (const entityType of ['Task', 'invoice-line', '', 'task_']) {
      expect(recordActivityInput.safeParse({ ...event, entityType }).success, entityType).toBe(false)
    }
    expect(recordActivityInput.safeParse({ ...event, actorType: 'system' }).success).toBe(false)
  })
})

describe('activityChange', () => {
  test('accepts a field alone or with scalar values', () => {
    expect(activityChange.parse({ field: 'title' })).toEqual({ field: 'title' })
    expect(activityChange.parse({ field: 'status', from: 'pending', to: null })).toEqual({
      field: 'status',
      from: 'pending',
      to: null,
    })
  })

  test('refuses an object value and an empty field', () => {
    expect(activityChange.safeParse({ field: 'body', to: { text: 'x' } }).success).toBe(false)
    expect(activityChange.safeParse({ field: '' }).success).toBe(false)
  })
})

describe('listActivityQuery', () => {
  test('reads the query string, five events by default', () => {
    expect(listActivityQuery.parse({})).toEqual({ limit: 5 })
    expect(listActivityQuery.parse({ cursor: '12', limit: '20' })).toEqual({ cursor: 12, limit: 20 })
  })

  test('refuses a limit outside 1..50 and a cursor that is no id', () => {
    for (const limit of ['0', '51']) expect(listActivityQuery.safeParse({ limit }).success, limit).toBe(false)
    for (const cursor of ['0', '-1', 'abc']) expect(listActivityQuery.safeParse({ cursor }).success, cursor).toBe(false)
  })
})
