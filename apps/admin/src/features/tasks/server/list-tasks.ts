import { createServerFn } from '@tanstack/react-start'
import { listTasksQuery } from '@tc96/tasks/contract'
import { listTasks } from '../api/list-tasks'

/**
 * One page of the active organization's tasks, for the `/tasks` route's loader. A server function is a public endpoint,
 * so it validates its own input with the package's `listTasksQuery`, the same schema the api validates with.
 */
export const listTasksFn = createServerFn({ method: 'GET' })
  .validator(listTasksQuery)
  .handler(async ({ data }) => listTasks(data))
