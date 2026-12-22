import type { CreateTaskBody, ListTasksQuery, UpdateTaskBody } from './contract'
import type { TaskScope, TasksGateway } from './gateway'

export type CreateTaskInput = TaskScope & { task: CreateTaskBody }

/** Creates a task of the organization, not completed. */
export const createTask = (tasks: TasksGateway, input: CreateTaskInput) => tasks.create(input)

/** One page of the organization's tasks, oldest first, and whether more follow. */
export async function listTasks(tasks: TasksGateway, input: TaskScope & ListTasksQuery) {
  const { items, total } = await tasks.list(input)
  return { items, total, hasMore: input.offset + items.length < total }
}

/** One task of the organization, or `undefined` for an unknown id and for a task of another organization. */
export const getTask = (tasks: TasksGateway, input: TaskScope & { id: number }) => tasks.find(input)

export type UpdateTaskInput = TaskScope & { id: number; patch: UpdateTaskBody }

/**
 * Changes the title, the completed flag, or both. Only those two fields reach the gateway, by name, never the patch
 * itself, so a key the type does not allow is never written. `undefined` for an unknown id and for a task of another
 * organization, which is left untouched.
 */
export const updateTask = (tasks: TasksGateway, { id, organizationId, patch }: UpdateTaskInput) =>
  tasks.update({ id, organizationId, changes: { title: patch.title, completed: patch.completed } })

/** The use-cases bound to their gateway: what the composition root hands to a server module (ARCH-APP-04). */
export const createTasksUseCases = (tasks: TasksGateway) => ({
  createTask: (input: CreateTaskInput) => createTask(tasks, input),
  listTasks: (input: TaskScope & ListTasksQuery) => listTasks(tasks, input),
  getTask: (input: TaskScope & { id: number }) => getTask(tasks, input),
  updateTask: (input: UpdateTaskInput) => updateTask(tasks, input),
})

export type TasksUseCases = ReturnType<typeof createTasksUseCases>
