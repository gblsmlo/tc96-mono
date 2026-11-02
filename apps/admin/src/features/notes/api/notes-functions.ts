import { createServerFn } from '@tanstack/react-start'
import { getRequestHeader } from '@tanstack/react-start/server'
import type { CreateNoteBody, UpdateNoteBody } from '@tc96/notes/contract'
import { createNoteInput, listNotesQuery, noteParams, updateNoteInput } from '@tc96/notes/contract/query'
import { z } from 'zod'
import { type Settled, settle, settleRead } from '../../core'
import { createApiClient, serverEnv } from '../../core/server'
import type { NoteRecord } from './note-record'

// The notes' server functions: the admin's only door to the api for note data (ADR-0005 §5). Each validates its own
// input with the contract's table-free schemas (ADR-0006) and answers a `Settled`. The barrel exports none of them.
//
// The body is the one cast in this file. The contract types it as a recursive rich-text tree that the server-function
// boundary cannot prove serializable, so what leaves is typed `NoteRecord` (plain JSON), and what arrives is checked
// at runtime by the validator above and by the api's own body schema, which is why the table-bound type is asserted.

const client = () => createApiClient(getRequestHeader('cookie'), serverEnv().API_URL)

/** One page of notes, most recently changed first. The api sends no total: a short page is the last one. */
export const listNotesFn = createServerFn({ method: 'GET' })
  .validator(listNotesQuery)
  .handler(async ({ data }): Promise<Settled<NoteRecord[]>> => {
    const result = settle(await client().notes.get({ query: data }))
    return result.ok ? { ok: true, data: result.data.items as unknown as NoteRecord[] } : result
  })

/** One note; `null` when the api says 404. */
export const getNoteFn = createServerFn({ method: 'GET' })
  .validator(noteParams)
  .handler(async ({ data }): Promise<Settled<NoteRecord | null>> => {
    const result = settleRead(await client().notes({ id: data.id }).get())
    return result.ok ? { ok: true, data: result.data as unknown as NoteRecord | null } : result
  })

export const createNoteFn = createServerFn({ method: 'POST' })
  .validator(createNoteInput)
  .handler(async ({ data }): Promise<Settled<NoteRecord>> => {
    const result = settle(await client().notes.post(data as CreateNoteBody))
    return result.ok ? { ok: true, data: result.data as unknown as NoteRecord } : result
  })

export const deleteNoteFn = createServerFn({ method: 'POST' })
  .validator(noteParams)
  .handler(async ({ data }): Promise<Settled<true>> => {
    const result = await client().notes({ id: data.id }).delete()
    // A 204 carries no body: the answer is `true`, or the problem.
    return result.error ? settle(result) : { ok: true, data: true }
  })

export const updateNoteFn = createServerFn({ method: 'POST' })
  .validator(z.object({ id: noteParams.shape.id, changes: updateNoteInput }))
  .handler(async ({ data }): Promise<Settled<NoteRecord>> => {
    const result = settle(
      await client()
        .notes({ id: data.id })
        .patch(data.changes as UpdateNoteBody),
    )
    return result.ok ? { ok: true, data: result.data as unknown as NoteRecord } : result
  })
