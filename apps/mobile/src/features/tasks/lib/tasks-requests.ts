import type { ListTasksQuery, TaskPage } from '@tc96/tasks/contract'
import type { Api } from './api-client'

/** Why the tasks did not come: no session, no active organization, or anything else (the api down, the network). */
export type TasksFailure = 'signed-out' | 'no-organization' | 'failed'

/** The answer of a tasks request: the page, or why there is none. A request never throws. */
export type TasksResult = { ok: true; page: TaskPage } | { ok: false; failure: TasksFailure }

const failureOf = (status: unknown): TasksFailure => {
  if (status === 401) return 'signed-out'
  if (status === 403) return 'no-organization'
  return 'failed'
}

/** One page of the active organization's tasks. */
export async function listTasks(api: Api, query: ListTasksQuery): Promise<TasksResult> {
  try {
    const { data, error } = await api.tasks.get({ query })
    return error ? { ok: false, failure: failureOf(error.status) } : { ok: true, page: data }
  } catch {
    return { ok: false, failure: 'failed' }
  }
}
