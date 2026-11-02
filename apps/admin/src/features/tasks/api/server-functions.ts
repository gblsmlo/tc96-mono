import { createServerFn } from '@tanstack/react-start'
import { getRequestHeader } from '@tanstack/react-start/server'
import {
  checklistItemInput,
  checklistItemParams,
  checklistItemPatchInput,
  createTaskInput,
  listTasksQuery,
  taskParams,
  updateTaskInput,
} from '@tc96/tasks/contract/query'
import { z } from 'zod'
import { type Settled, settle, settleRead } from '../../core'
import { createApiClient, serverEnv } from '../../core/server'

// The server functions of the tasks screens: each one builds the api client with the request's cookie, so the cookie
// and `API_URL` never reach the browser, and answers `Settled` so the problem's `status` and `errors` survive the
// server-function boundary. Inputs are the contract's table-free schemas (ADR-0006); the api stays the authority. No
// input holds a slug or an organization id: the api reads the workspace from the session (ADR-0001 §5).

const client = () => createApiClient(getRequestHeader('cookie'), serverEnv().API_URL)

// A task's `body` is a recursive rich-text type that the server-function serializer cannot prove serializable, though
// it is plain JSON. The answer crosses as `any`, and `tasks-api.tsx` gives it the api's type back at the one place it
// leaves a server function.
const wire = <T>(settled: Settled<T>): Settled<any> => settled

// The write inputs carry the same rich text under the contract's looser table-free type; the api validates it again.
const body = <T>(input: T) => input as never

export const listTasksFn = createServerFn({ method: 'GET' })
  .validator(listTasksQuery)
  .handler(async ({ data }) => wire(settle(await client().tasks.get({ query: data }))))

export const getTaskFn = createServerFn({ method: 'GET' })
  .validator(taskParams)
  .handler(async ({ data }) => wire(settleRead(await client().tasks({ id: data.id }).get())))

export const listChecklistFn = createServerFn({ method: 'GET' })
  .validator(taskParams)
  .handler(async ({ data }) => wire(settleRead(await client().tasks({ id: data.id }).checklist.get())))

export const listMembersFn = createServerFn({ method: 'GET' }).handler(async () =>
  wire(settle(await client().members.get())),
)

export const createTaskFn = createServerFn({ method: 'POST' })
  .validator(createTaskInput)
  .handler(async ({ data }) => wire(settle(await client().tasks.post(body(data)))))

export const updateTaskFn = createServerFn({ method: 'POST' })
  .validator(z.object({ id: taskParams.shape.id, changes: updateTaskInput }))
  .handler(async ({ data }) => wire(settle(await client().tasks({ id: data.id }).patch(body(data.changes)))))

export const archiveTaskFn = createServerFn({ method: 'POST' })
  .validator(z.object({ id: taskParams.shape.id, archive: z.boolean() }))
  .handler(async ({ data }) => {
    const task = client().tasks({ id: data.id })
    return wire(settle(await (data.archive ? task.archive.post() : task.unarchive.post())))
  })

export const addChecklistItemFn = createServerFn({ method: 'POST' })
  .validator(z.object({ id: taskParams.shape.id, item: checklistItemInput }))
  .handler(async ({ data }) => wire(settle(await client().tasks({ id: data.id }).checklist.post(data.item))))

export const patchChecklistItemFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      id: checklistItemParams.shape.id,
      itemId: checklistItemParams.shape.itemId,
      changes: checklistItemPatchInput,
    }),
  )
  .handler(async ({ data }) =>
    wire(settle(await client().tasks({ id: data.id }).checklist({ itemId: data.itemId }).patch(data.changes))),
  )

export const removeChecklistItemFn = createServerFn({ method: 'POST' })
  .validator(checklistItemParams)
  .handler(async ({ data }): Promise<Settled<null>> => {
    const { error } = await client().tasks({ id: data.id }).checklist({ itemId: data.itemId }).delete()
    return error ? settle({ data: null, error }) : { ok: true, data: null }
  })
