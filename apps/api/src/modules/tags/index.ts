import type { Auth } from '@tc96/auth'
import type { Database } from '@tc96/database'
import { recordRefParams } from '@tc96/records'
import { TAGGABLE_RECORD_TYPES } from '@tc96/records/contract/query'
import {
  createTag,
  createTagBody,
  listTags,
  recordTagsBody,
  removeTag,
  setRecordTags,
  tagParams,
  tagResponse,
  updateTag,
  updateTagBody,
} from '@tc96/tags'
import { canManageWorkspace } from '@tc96/workspaces'
import { Elysia, t } from 'elysia'
import { z } from 'zod'
import type { Adapters } from '../../adapters'
import { problem, problemSchema } from '../../utils/problem'
import { workspacePlugin } from '../../utils/workspace'

// A note or a document has no tags (AC-41): the type in the path fails validation, 422.
const taggedParams = z.object({ type: z.enum(TAGGABLE_RECORD_TYPES), id: recordRefParams.shape.id })

const forbidden = () => problem(403, 'Forbidden', { code: 'forbidden' })
const duplicate = () => problem(409, 'A tag with that name exists', { code: 'duplicate' })
const tagNotFound = () => problem(404, 'Tag not found')
const recordNotFound = () => problem(404, 'Record not found')
const unknownTag = () =>
  problem(422, 'Invalid request', { code: 'unknown-tag', errors: [{ path: ['tagIds'], message: 'Invalid value' }] })
const tooManyTags = () =>
  problem(422, 'Invalid request', { code: 'too-many-tags', errors: [{ path: ['tagIds'], message: 'Invalid value' }] })

const problems = { 401: problemSchema, 403: problemSchema }

/**
 * The workspace's tag catalog and the tags of a record. Every member reads the catalog; only an owner or an admin
 * changes it (AC-39). A removed tag leaves the catalog and its records (it is archived, never a record: ADR-0002 rule 6).
 * Tags go on tasks and agenda entries only (AC-41).
 */
export const tagsModule = (db: Database, auth: Auth, adapters: Adapters) =>
  new Elysia({ detail: { tags: ['tags'] } })
    .use(workspacePlugin(db, auth))
    .get('/tags', ({ userId, organizationId }) => listTags(db, { userId, organizationId }), {
      workspace: true,
      response: { 200: z.array(tagResponse), ...problems },
      detail: { summary: "The workspace's tags", operationId: 'listTags' },
    })
    .post(
      '/tags',
      async ({ userId, organizationId, role, body, set, status }) => {
        if (!canManageWorkspace(role)) return status(403, forbidden())
        const created = await createTag(db, { userId, organizationId }, body)
        if (created === 'duplicate') return status(409, duplicate())
        set.headers.location = `/tags/${created.id}`
        return status(201, created)
      },
      {
        workspace: true,
        body: createTagBody,
        response: { 201: tagResponse, ...problems, 409: problemSchema, 422: problemSchema },
        detail: { summary: 'Add a tag to the catalog (owner, admin)', operationId: 'createTag' },
      },
    )
    .patch(
      '/tags/:id',
      async ({ userId, organizationId, role, params: { id }, body, status }) => {
        if (!canManageWorkspace(role)) return status(403, forbidden())
        const outcome = await updateTag(db, { userId, organizationId }, id, body)
        if (outcome === 'not-found') return status(404, tagNotFound())
        if (outcome === 'duplicate') return status(409, duplicate())
        return status(200, outcome)
      },
      {
        workspace: true,
        params: tagParams,
        body: updateTagBody,
        response: { 200: tagResponse, ...problems, 404: problemSchema, 409: problemSchema, 422: problemSchema },
        detail: { summary: 'Rename or recolor a tag (owner, admin)', operationId: 'updateTag' },
      },
    )
    .delete(
      '/tags/:id',
      async ({ userId, organizationId, role, params: { id }, status }) => {
        if (!canManageWorkspace(role)) return status(403, forbidden())
        const outcome = await removeTag(db, { userId, organizationId }, id)
        if (outcome === 'not-found') return status(404, tagNotFound())
        return status(204, undefined)
      },
      {
        workspace: true,
        params: tagParams,
        response: { 204: t.Void(), ...problems, 404: problemSchema },
        detail: { summary: 'Remove a tag from the catalog (owner, admin)', operationId: 'removeTag' },
      },
    )
    .put(
      '/records/:type/:id/tags',
      async ({ userId, organizationId, params: { type, id }, body, status }) => {
        const scope = { userId, organizationId }
        const outcome = await setRecordTags(db, scope, { type, id }, body.tagIds, {
          readable: (db, scope, ids) => adapters[type].readable(db, scope, ids),
        })
        if (outcome === 'not-found') return status(404, recordNotFound())
        if (outcome === 'unknown-tag') return status(422, unknownTag())
        if (outcome === 'too-many-tags') return status(422, tooManyTags())
        return status(200, outcome)
      },
      {
        workspace: true,
        params: taggedParams,
        body: recordTagsBody,
        response: { 200: z.array(tagResponse), ...problems, 404: problemSchema, 422: problemSchema },
        detail: { summary: "Set a task's or agenda entry's tags", operationId: 'setRecordTags' },
      },
    )
