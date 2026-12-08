import { describe, expect, spyOn, test } from 'bun:test'
import { QueryClient } from '@tanstack/react-query'
import { parseTaskId } from '../src/features/tasks/lib/task-id'
import { tasksMutations } from '../src/features/tasks/lib/tasks-mutations'
import { tasksQueries } from '../src/features/tasks/lib/tasks-queries'

describe('parseTaskId', () => {
  test('reads a positive integer', () => {
    expect(parseTaskId('7')).toBe(7)
  })

  test.each(['abc', '0', '-1', '1.5', ''])('is null for %p', (segment) => {
    expect(parseTaskId(segment)).toBeNull()
  })
})

describe('tasksQueries', () => {
  test('a list key carries the page, so another page is another entry', () => {
    expect([...tasksQueries.list({ limit: 20, offset: 20 }).queryKey]).toEqual([
      'tasks',
      'list',
      { limit: 20, offset: 20 },
    ])
  })

  test('every read sits under the key a mutation invalidates', () => {
    expect(tasksQueries.list({ limit: 20, offset: 0 }).queryKey[0]).toBe(tasksQueries.all[0])
    expect(tasksQueries.detail(1).queryKey[0]).toBe(tasksQueries.all[0])
  })
})

const task = { id: 1, title: 'Escrever a spec', completed: true, createdAt: new Date(0), updatedAt: new Date(0) }
const forbidden = { forbidden: true as const, reason: 'no-organization' as const }
const patch = { id: 1, patch: { completed: true } }

/** Runs a mutation's `onSuccess` with a client whose invalidation is observed. */
const afterSaving = async <T, V>(
  options: {
    mutationKey?: readonly unknown[]
    onSuccess?: (data: T, variables: V, onMutateResult: undefined, context: never) => unknown
  },
  result: T,
  variables: V,
) => {
  const client = new QueryClient()
  const invalidate = spyOn(client, 'invalidateQueries')
  await options.onSuccess?.(result, variables, undefined, {
    client,
    meta: undefined,
    mutationKey: options.mutationKey,
  } as never)
  return invalidate
}

describe('tasksMutations', () => {
  test('a saved change invalidates every tasks read', async () => {
    const invalidate = await afterSaving(tasksMutations.update, task, patch)
    expect(invalidate).toHaveBeenCalledWith({ queryKey: tasksQueries.all })
  })

  test('a created task invalidates every tasks read', async () => {
    const invalidate = await afterSaving(tasksMutations.create, task, { title: 'Escrever a spec' })
    expect(invalidate).toHaveBeenCalledWith({ queryKey: tasksQueries.all })
  })

  test.each([
    ['a 403', forbidden],
    ['a task of another organization', 'not-found' as const],
  ])('a refusal (%s) invalidates nothing', async (_name, result) => {
    const invalidate = await afterSaving(tasksMutations.update, result, patch)
    expect(invalidate).not.toHaveBeenCalled()
  })
})
