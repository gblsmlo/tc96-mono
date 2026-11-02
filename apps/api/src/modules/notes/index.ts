import type { Auth } from '@tc96/auth'
import type { Database } from '@tc96/database'
import {
  createNote,
  createNoteBody,
  deleteNote,
  getNote,
  listNotes,
  listNotesQuery,
  noteParams,
  noteResponse,
  updateNote,
  updateNoteBody,
} from '@tc96/notes'
import { Elysia, t } from 'elysia'
import { z } from 'zod'
import { problem, problemSchema } from '../../utils/problem'
import { workspacePlugin } from '../../utils/workspace'

// Another workspace's note and an unknown id are the same answer (AC-13): one body, no id in it.
const notFound = () => problem(404, 'Note not found')
const forbidden = () => problem(403, 'Forbidden', { code: 'forbidden' })

/**
 * Notes: every active member reads every note of the workspace, only the author changes one (AC-60). The body is
 * rich text that reads back unchanged (AC-31). Its author deletes it and its trail stays (AC-62).
 */
export const notesModule = (db: Database, auth: Auth) =>
  new Elysia({ prefix: '/notes', detail: { tags: ['notes'] } })
    .use(workspacePlugin(db, auth))
    .get(
      '',
      async ({ userId, organizationId, query }) => {
        const scope = { userId, organizationId }
        return listNotes(db, scope, query)
      },
      {
        workspace: true,
        query: listNotesQuery,
        response: { 200: z.object({ items: z.array(noteResponse) }), 401: problemSchema, 403: problemSchema },
        detail: { summary: 'The workspace notes, most recently changed first', operationId: 'listNotes' },
      },
    )
    .post(
      '',
      async ({ userId, organizationId, body, set, status }) => {
        const created = await createNote(db, { userId, organizationId }, body)
        set.headers.location = `/notes/${created.id}`
        return status(201, created)
      },
      {
        workspace: true,
        body: createNoteBody,
        response: { 201: noteResponse, 401: problemSchema, 403: problemSchema, 422: problemSchema },
        detail: { summary: 'Create a note', operationId: 'createNote' },
      },
    )
    .get(
      '/:id',
      async ({ userId, organizationId, params: { id }, status }) => {
        const note = await getNote(db, { userId, organizationId }, id)
        if (note === 'not-found') return status(404, notFound())
        return status(200, note)
      },
      {
        workspace: true,
        params: noteParams,
        response: { 200: noteResponse, 401: problemSchema, 403: problemSchema, 404: problemSchema },
        detail: { summary: 'Open a note', operationId: 'getNote' },
      },
    )
    .patch(
      '/:id',
      async ({ userId, organizationId, params: { id }, body, status }) => {
        const outcome = await updateNote(db, { userId, organizationId }, id, body)
        if (outcome === 'forbidden') return status(403, forbidden())
        if (outcome === 'not-found') return status(404, notFound())
        return status(200, outcome)
      },
      {
        workspace: true,
        params: noteParams,
        body: updateNoteBody,
        response: {
          200: noteResponse,
          401: problemSchema,
          403: problemSchema,
          404: problemSchema,
          422: problemSchema,
        },
        detail: { summary: 'Change a note (author only)', operationId: 'updateNote' },
      },
    )
    .delete(
      '/:id',
      async ({ userId, organizationId, params: { id }, status }) => {
        const outcome = await deleteNote(db, { userId, organizationId }, id)
        if (outcome === 'forbidden') return status(403, forbidden())
        if (outcome === 'not-found') return status(404, notFound())
        return status(204, undefined)
      },
      {
        workspace: true,
        params: noteParams,
        response: { 204: t.Void(), 401: problemSchema, 403: problemSchema, 404: problemSchema },
        detail: { summary: 'Delete a note (author only); its trail is kept', operationId: 'deleteNote' },
      },
    )
