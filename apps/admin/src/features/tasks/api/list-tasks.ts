import type { ListTasksQuery } from '@tc96/tasks/contract'
import { createApiClient, forbiddenFrom } from '../../users'

/** The page, or `Forbidden` when the api answers 403 (no active organization); any other failure throws. */
export async function listTasks(query: ListTasksQuery) {
  const { data: page, error } = await createApiClient().tasks.get({ query })
  if (error?.status === 403) return forbiddenFrom(error.value)
  if (error) throw error
  return page
}
