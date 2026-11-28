import { createServerFn } from '@tanstack/react-start'
import { listTasksQuery, type ListTasksQuery } from '@tc96/tasks/contract'
import { createApiClient, forbiddenFrom } from '../../users'

/**
 * One page of the active organization's tasks, read from the api. A server function is a public endpoint, so it
 * validates its own input with the package's `listTasksQuery`, the same schema the api validates with.
 */
export const listTasksFn = createServerFn({ method: 'GET' })
  .validator(listTasksQuery)
  .handler(async ({ data }) => listTasks(data))

/** The page, or `Forbidden` when the api answers 403 (no active organization); any other failure throws. */
export async function listTasks(query: ListTasksQuery) {
  const { data: page, error } = await createApiClient().tasks.get({ query })
  if (error?.status === 403) return forbiddenFrom(error.value)
  if (error) throw error
  return page
}
