import { describe, expect, test } from 'bun:test'
import { taskPriority, taskRecurrenceFrequency, taskStatus, taskType, taskVisibility } from '@tc96/database/schemas'
import {
  CREATOR_ONLY_FIELDS,
  taskPriorities,
  taskRecurrenceFrequencies,
  taskStatuses,
  taskTypes,
  taskVisibilities,
} from '../src/contract/query'

// The value lists in query.ts are `as const` for the browser; the enums are the database's. They must match.
describe('vocabulary equals the enums', () => {
  test.each([
    ['task_type', taskTypes, taskType.enumValues],
    ['task_status', taskStatuses, taskStatus.enumValues],
    ['task_priority', taskPriorities, taskPriority.enumValues],
    ['task_visibility', taskVisibilities, taskVisibility.enumValues],
    ['task_recurrence_frequency', taskRecurrenceFrequencies, taskRecurrenceFrequency.enumValues],
  ])('%s', (_name, list, enumValues) => {
    expect([...list]).toEqual([...enumValues])
  })

  test('the creator-only fields', () => {
    expect([...CREATOR_ONLY_FIELDS]).toEqual(['assigneeUserId', 'visibility'])
  })

  test('there is no client task type (AC-57)', () => {
    expect(taskTypes).toHaveLength(6)
  })
})
