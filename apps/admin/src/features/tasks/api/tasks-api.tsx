import type { ChecklistItemResponse, TaskResponse } from '@tc96/tasks/contract'
import type {
  ChecklistItemInput,
  ChecklistItemPatchInput,
  CreateTaskInput,
  ListTasksQuery,
  UpdateTaskInput,
} from '@tc96/tasks/contract/query'
import type { MemberResponse } from '@tc96/workspaces/contract'
import { createContext, type ReactNode, useContext } from 'react'
import { unwrap } from '../../core'
import {
  addChecklistItemFn,
  archiveTaskFn,
  createTaskFn,
  getTaskFn,
  listChecklistFn,
  listMembersFn,
  listTasksFn,
  patchChecklistItemFn,
  removeChecklistItemFn,
  updateTaskFn,
} from './server-functions'

export type TaskPage = { items: TaskResponse[]; total: number }

/**
 * Everything the tasks screens ask of the server. A read answers `null` for a task the api hides (404); a write throws
 * an `ApiProblemError` carrying the api's problem. The default is the server functions; a test hands in its own.
 */
export type TasksApi = {
  list: (query: ListTasksQuery) => Promise<TaskPage>
  get: (id: number) => Promise<TaskResponse | null>
  checklist: (id: number) => Promise<ChecklistItemResponse[] | null>
  members: () => Promise<MemberResponse[]>
  create: (input: CreateTaskInput) => Promise<TaskResponse>
  update: (id: number, changes: UpdateTaskInput) => Promise<TaskResponse>
  setArchived: (id: number, archive: boolean) => Promise<TaskResponse>
  addItem: (id: number, item: ChecklistItemInput) => Promise<ChecklistItemResponse>
  patchItem: (id: number, itemId: number, changes: ChecklistItemPatchInput) => Promise<ChecklistItemResponse>
  removeItem: (id: number, itemId: number) => Promise<void>
}

export const serverTasksApi: TasksApi = {
  list: async (query) => unwrap(await listTasksFn({ data: query })),
  get: async (id) => unwrap(await getTaskFn({ data: { id } })),
  checklist: async (id) => unwrap(await listChecklistFn({ data: { id } })),
  members: async () => unwrap(await listMembersFn()),
  create: async (input) => unwrap(await createTaskFn({ data: input })),
  update: async (id, changes) => unwrap(await updateTaskFn({ data: { id, changes } })),
  setArchived: async (id, archive) => unwrap(await archiveTaskFn({ data: { id, archive } })),
  addItem: async (id, item) => unwrap(await addChecklistItemFn({ data: { id, item } })),
  patchItem: async (id, itemId, changes) => unwrap(await patchChecklistItemFn({ data: { id, itemId, changes } })),
  removeItem: async (id, itemId) => {
    unwrap(await removeChecklistItemFn({ data: { id, itemId } }))
  },
}

const TasksApiContext = createContext<TasksApi>(serverTasksApi)

/** Gives the tasks screens below it another api than the server functions (a test's, a story's). */
export function TasksApiProvider({ api, children }: { api: TasksApi; children: ReactNode }) {
  return <TasksApiContext.Provider value={api}>{children}</TasksApiContext.Provider>
}

export const useTasksApi = () => useContext(TasksApiContext)
