import type { CreateTaskBody, ListTasksQuery, UpdateTaskBody } from '@tc96/tasks/contract'
import { createApiClient, forbiddenFrom } from '../../core'

/** The page, or `Forbidden` when the api answers 403 (no active organization); any other failure throws. */
export async function listTasks(query: ListTasksQuery) {
  const { data: page, error } = await createApiClient().tasks.get({ query })
  if (error?.status === 403) return forbiddenFrom(error.value)
  if (error) throw error
  return page
}

/**
 * One task of the active organization, read from the api: the task, `null` when the api answers 404 (an unknown id, or
 * a task of another organization), or `Forbidden` on a 403. Any other failure throws, for the route's error screen.
 */
export async function getTask(id: number) {
  const { data: task, error } = await createApiClient().tasks({ id }).get()
  if (error?.status === 404) return null
  if (error?.status === 403) return forbiddenFrom(error.value)
  if (error) throw error
  return task
}

/** The created task, or `Forbidden` on a 403 (no active organization). Any other failure throws. */
export async function createTask(body: CreateTaskBody) {
  const { data: task, error } = await createApiClient().tasks.post(body)
  if (error?.status === 403) return forbiddenFrom(error.value)
  if (error) throw error
  return task
}

/**
 * The updated task, or an expected refusal as a value: `'not-found'` on a 404 (the task is not of the active
 * organization), `Forbidden` on a 403. Any other failure throws.
 */
export async function updateTask({ id, patch }: { id: number; patch: UpdateTaskBody }) {
  const { data: task, error } = await createApiClient().tasks({ id }).patch(patch)
  if (error?.status === 404) return 'not-found' as const
  if (error?.status === 403) return forbiddenFrom(error.value)
  if (error) throw error
  return task
}
