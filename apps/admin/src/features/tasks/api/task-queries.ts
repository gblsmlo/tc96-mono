import { queryOptions } from '@tanstack/react-query'
import type { ListTasksQuery } from '@tc96/tasks/contract/query'
import { serverTasksApi, type TasksApi } from './tasks-api'

/**
 * The cache keys of the tasks screens, all rooted `['tasks']`. Each key holds every input of the server function that
 * fills it (the list's whole query, a task's id), and none holds a slug or an organization id: the api reads the
 * workspace from the session, and logout clears the client (ADR-0005 §3).
 */
export const taskKeys = {
  all: ['tasks'] as const,
  lists: () => [...taskKeys.all, 'list'] as const,
  list: (query: ListTasksQuery) => [...taskKeys.lists(), query] as const,
  details: () => [...taskKeys.all, 'detail'] as const,
  detail: (id: number) => [...taskKeys.details(), id] as const,
  checklists: () => [...taskKeys.all, 'checklist'] as const,
  checklist: (id: number) => [...taskKeys.checklists(), id] as const,
  members: () => [...taskKeys.all, 'members'] as const,
}

/**
 * One `queryOptions` per read, shared by the route loader and the component (TSQ-BASE-09). Freshness is the client's
 * default 30 000 ms: a task changes when a teammate saves it, and every write of this screen invalidates its own keys.
 * A hidden task is `null`, not an error (TSQ-BASE-04).
 */
export const taskQueries = {
  list: (query: ListTasksQuery, api: TasksApi = serverTasksApi) =>
    queryOptions({ queryKey: taskKeys.list(query), queryFn: () => api.list(query) }),
  detail: (id: number, api: TasksApi = serverTasksApi) =>
    queryOptions({ queryKey: taskKeys.detail(id), queryFn: () => api.get(id) }),
  checklist: (id: number, api: TasksApi = serverTasksApi) =>
    queryOptions({ queryKey: taskKeys.checklist(id), queryFn: () => api.checklist(id) }),
  members: (api: TasksApi = serverTasksApi) =>
    queryOptions({ queryKey: taskKeys.members(), queryFn: () => api.members() }),
}
