import type { CreateTaskBody, ListTasksQuery, Task, TaskPage, UpdateTaskBody } from '@tc96/tasks/contract'
import { api } from './api-client'

/**
 * Why a tasks request did not give its answer, in the words a screen needs: no session, no active organization, a task
 * that is not of the organization, or anything else (the api down, a 500, the network).
 */
export type TasksFailure = 'signed-out' | 'no-organization' | 'not-found' | 'failed'

/** The answer of a tasks request: the value, or why there is none. A request never throws. */
export type TasksResult<T> = { ok: true; value: T } | { ok: false; failure: TasksFailure }

const failureOf = (status: unknown): TasksFailure => {
  if (status === 401) return 'signed-out'
  if (status === 403) return 'no-organization'
  if (status === 404) return 'not-found'
  return 'failed'
}

const failed = <T>(failure: TasksFailure): TasksResult<T> => ({ ok: false, failure })

/** One page of the active organization's tasks. */
export async function listTasks(query: ListTasksQuery): Promise<TasksResult<TaskPage>> {
  try {
    const { data, error } = await api.tasks.get({ query })
    return error ? failed(failureOf(error.status)) : { ok: true, value: data }
  } catch {
    return failed('failed')
  }
}

/** One task of the active organization. */
export async function getTask(id: number): Promise<TasksResult<Task>> {
  try {
    const { data, error } = await api.tasks({ id }).get()
    return error ? failed(failureOf(error.status)) : { ok: true, value: data }
  } catch {
    return failed('failed')
  }
}

/** Creates a task in the active organization. */
export async function createTask(body: CreateTaskBody): Promise<TasksResult<Task>> {
  try {
    const { data, error } = await api.tasks.post(body)
    return error ? failed(failureOf(error.status)) : { ok: true, value: data }
  } catch {
    return failed('failed')
  }
}

/** Renames a task of the active organization, or marks it done or not done. */
export async function updateTask(id: number, patch: UpdateTaskBody): Promise<TasksResult<Task>> {
  try {
    const { data, error } = await api.tasks({ id }).patch(patch)
    return error ? failed(failureOf(error.status)) : { ok: true, value: data }
  } catch {
    return failed('failed')
  }
}
