import { queryOptions } from '@tanstack/react-query'
import type { ListTasksQuery } from '@tc96/tasks/contract'
import { getTaskFn, listTasksFn } from '../functions/tasks.functions'

/**
 * The tasks reads, one key and one server function each, shared by the route's loader (which fills the cache) and the
 * route page (which reads it). A mutation invalidates `all`.
 */
export const tasksQueries = {
  all: ['tasks'] as const,
  list: (search: ListTasksQuery) =>
    queryOptions({ queryKey: ['tasks', 'list', search], queryFn: () => listTasksFn({ data: search }) }),
  detail: (id: number) =>
    queryOptions({ queryKey: ['tasks', 'detail', id], queryFn: () => getTaskFn({ data: { id } }) }),
}
