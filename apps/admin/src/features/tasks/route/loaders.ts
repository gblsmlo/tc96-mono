import type { QueryClient } from '@tanstack/react-query'
import { notFound } from '@tanstack/react-router'
import { taskParams } from '@tc96/tasks/contract/query'
import { taskQueries } from '../api/task-queries'
import { serverTasksApi, type TasksApi } from '../api/tasks-api'
import type { TasksSearch } from './search'

// A loader warms the cache with the same `queryOptions` the component reads, with a cache-respecting read (TSR-LOAD-15,
// TSR-LOAD-16): `staleTime: 'static'` returns what is cached and fetches only what is missing. The component's
// `useSuspenseQuery` then applies the client's own freshness. `api` is the server functions, and a test's own.

/** The id in the URL as a number, or `null` when it is not a task id. */
export function parseTaskId(raw: string): number | null {
  const parsed = taskParams.shape.id.safeParse(raw)
  return parsed.success ? parsed.data : null
}

export async function loadTasksList(
  queryClient: QueryClient,
  search: TasksSearch,
  api: TasksApi = serverTasksApi,
): Promise<void> {
  await queryClient.query({ ...taskQueries.list(search, api), staleTime: 'static' })
}

/**
 * The task page's data. An id that is not a number, one the api does not know, another workspace's and a restricted
 * task the viewer may not read are all `notFound()`: the api answers them with the same 404 (AC-13, AC-25).
 */
export async function loadTask(queryClient: QueryClient, rawId: string, api: TasksApi = serverTasksApi): Promise<void> {
  const id = parseTaskId(rawId)
  if (id === null) throw notFound()
  const task = await queryClient.query({ ...taskQueries.detail(id, api), staleTime: 'static' })
  if (!task) throw notFound()
  await Promise.all([
    queryClient.query({ ...taskQueries.checklist(id, api), staleTime: 'static' }),
    queryClient.query({ ...taskQueries.members(api), staleTime: 'static' }),
  ])
}
