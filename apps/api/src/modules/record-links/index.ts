import type { Auth } from '@tc96/auth'
import type { Database } from '@tc96/database'
import {
  createRecordLink,
  createRecordLinkBody,
  listRecordLinks,
  type Readable,
  recordLinkParams,
  recordLinkResponse,
  removeRecordLink,
} from '@tc96/links'
import { recordRefParams, type Scope } from '@tc96/records'
import { LINKABLE_TYPES, type RecordRef } from '@tc96/records/contract/query'
import { Elysia, t } from 'elysia'
import { z } from 'zod'
import type { Adapters } from '../../adapters'
import { problem, problemSchema } from '../../utils/problem'
import { workspacePlugin } from '../../utils/workspace'

// Another workspace's record, an unknown id and one the caller cannot read are the same answer (AC-13, AC-42).
const recordNotFound = () => problem(404, 'Record not found')
const linkNotFound = () => problem(404, 'Link not found')
const duplicate = () => problem(409, 'These records are already linked', { code: 'duplicate' })
const invalidEnd = (end: 'from' | 'to') =>
  problem(422, 'Invalid request', { errors: [{ path: [end, 'type'], message: 'Invalid value' }] })

const problems = { 401: problemSchema, 403: problemSchema }

const isLinkable = (type: string) => (LINKABLE_TYPES as readonly string[]).includes(type)

// What the repository reads from the registry, only for the linkable types.
const readableOf = (adapters: Adapters): Readable => ({
  task: (db, scope, ids) => adapters.task.readable(db, scope, ids),
  agenda_entry: (db, scope, ids) => adapters.agenda_entry.readable(db, scope, ids),
})

// The repository hands over only refs the caller may read, so the title of a record the caller cannot read never
// leaves the api; each adapter is called with the ids of its own type.
const titlesOf =
  (db: Database, scope: Scope, adapters: Adapters) =>
  async (refs: RecordRef[]): Promise<Map<number, string>> => {
    const titles = new Map<number, string>()
    for (const type of LINKABLE_TYPES) {
      const ids = refs.filter((ref) => ref.type === type).map((ref) => ref.id)
      if (ids.length === 0) continue
      for (const [id, title] of await adapters[type].titles(db, scope, ids)) titles.set(id, title)
    }
    return titles
  }

/**
 * Links between tasks and agenda entries (AC-42, AC-64). A link shows from both ends, to a member who reads both, and
 * only such a member makes or removes it. A link is removed, never archived: it is not a record (ADR-0002 rule 6).
 */
export const recordLinksModule = (db: Database, auth: Auth, adapters: Adapters) =>
  new Elysia({ detail: { tags: ['links'] } })
    .use(workspacePlugin(db, auth))
    .get(
      '/records/:type/:id/links',
      async ({ userId, organizationId, params: { type, id }, status }) => {
        const scope = { userId, organizationId }
        const links = await listRecordLinks(
          db,
          scope,
          { type, id },
          { readable: readableOf(adapters), titles: titlesOf(db, scope, adapters) },
        )
        if (links === 'not-found') return status(404, recordNotFound())
        return status(200, links)
      },
      {
        workspace: true,
        params: recordRefParams,
        response: { 200: z.array(recordLinkResponse), ...problems, 404: problemSchema, 422: problemSchema },
        detail: { summary: "A task's or agenda entry's links, newest first", operationId: 'listRecordLinks' },
      },
    )
    .post(
      '/links',
      async ({ userId, organizationId, body, set, status }) => {
        // A note or a document is a record but never an end of a link (AC-42): a validation error, not a 404.
        if (!isLinkable(body.from.type)) return status(422, invalidEnd('from'))
        if (!isLinkable(body.to.type)) return status(422, invalidEnd('to'))
        const scope = { userId, organizationId }
        const created = await createRecordLink(db, scope, body, {
          readable: readableOf(adapters),
          titles: titlesOf(db, scope, adapters),
        })
        if (created === 'not-found') return status(404, recordNotFound())
        if (created === 'duplicate') return status(409, duplicate())
        // The body schema refuses a self-link first; this is the repository's own answer, kept as a guard.
        if (created === 'self-link') return status(422, problem(422, 'Invalid request'))
        set.headers.location = `/records/${body.from.type}/${body.from.id}/links`
        return status(201, created)
      },
      {
        workspace: true,
        body: createRecordLinkBody,
        response: { 201: recordLinkResponse, ...problems, 404: problemSchema, 409: problemSchema, 422: problemSchema },
        detail: { summary: 'Link a task or an agenda entry to another', operationId: 'createRecordLink' },
      },
    )
    .delete(
      '/links/:id',
      async ({ userId, organizationId, params: { id }, status }) => {
        const outcome = await removeRecordLink(db, { userId, organizationId }, id, { readable: readableOf(adapters) })
        if (outcome === 'not-found') return status(404, linkNotFound())
        return status(204, undefined)
      },
      {
        workspace: true,
        params: recordLinkParams,
        response: { 204: t.Void(), ...problems, 404: problemSchema },
        detail: { summary: 'Remove a link (a member who reads both ends)', operationId: 'removeRecordLink' },
      },
    )
