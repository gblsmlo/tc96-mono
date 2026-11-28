import { describe, expect, test } from 'bun:test'
import { getTask, listTasks, type Task, type TasksGateway, type UpdateTaskBody, updateTask } from '../src'

const task = (id: number): Task => ({
  id,
  title: `Task ${id}`,
  completed: false,
  createdAt: new Date(0),
  updatedAt: new Date(0),
})

/**
 * The tasks gateway in memory, for the use-cases on their own: no database. Every call is recorded in `calls`, in order,
 * with the input it received, so a test reads what reached the port. The SQL and the RLS policy are proved by the store,
 * in packages/infra/database/test/stores/tasks.test.ts.
 */
function memoryGateway(rows: Task[]) {
  const calls: [string, unknown][] = []
  const gateway: TasksGateway = {
    create: async (input) => {
      calls.push(['create', input])
      return { ...task(rows.length + 1), ...input.task }
    },
    list: async (input) => {
      calls.push(['list', input])
      return { items: rows.slice(input.offset, input.offset + input.limit), total: rows.length }
    },
    find: async (input) => {
      calls.push(['find', input])
      return rows.find((row) => row.id === input.id)
    },
    update: async (input) => {
      calls.push(['update', input])
      return rows.find((row) => row.id === input.id)
    },
  }
  return { gateway, calls }
}

describe('listTasks', () => {
  test('pages the tasks and says whether more follow', async () => {
    const { gateway } = memoryGateway([task(1), task(2), task(3)])
    expect(await listTasks(gateway, { organizationId: 1, limit: 2, offset: 0 })).toMatchObject({
      total: 3,
      hasMore: true,
    })
    expect((await listTasks(gateway, { organizationId: 1, limit: 2, offset: 2 })).hasMore).toBe(false)
  })
})

describe('getTask', () => {
  test('asks the gateway for the task of the organization, and is undefined for one it does not have', async () => {
    const { gateway, calls } = memoryGateway([task(1)])
    expect(await getTask(gateway, { id: 1, organizationId: 1 })).toMatchObject({ id: 1 })
    expect(await getTask(gateway, { id: 2, organizationId: 1 })).toBeUndefined()
    expect(calls).toEqual([
      ['find', { id: 1, organizationId: 1 }],
      ['find', { id: 2, organizationId: 1 }],
    ])
  })
})

describe('updateTask', () => {
  test('only the title and the completed flag reach the gateway, by name', async () => {
    const { gateway, calls } = memoryGateway([task(1)])
    const smuggled = { completed: true, organizationId: 9 } as unknown as UpdateTaskBody
    await updateTask(gateway, { id: 1, organizationId: 1, patch: smuggled })
    expect(calls).toEqual([['update', { id: 1, organizationId: 1, changes: { title: undefined, completed: true } }]])
  })
})
