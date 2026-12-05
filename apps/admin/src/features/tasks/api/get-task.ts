import { createApiClient, forbiddenFrom } from '../../users'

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
