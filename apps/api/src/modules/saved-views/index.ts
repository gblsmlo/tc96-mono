import type { Auth } from '@tc96/auth'
import type { Database } from '@tc96/database'
import {
  createSavedView,
  createSavedViewBody,
  deleteSavedView,
  listSavedViews,
  listSavedViewsQuery,
  renameSavedView,
  renameSavedViewBody,
  savedViewParams,
  savedViewResponse,
  type SavedViewResponse,
} from '@tc96/saved-views'
import type { Scope } from '@tc96/records'
import { listTags } from '@tc96/tags'
import { Elysia, t } from 'elysia'
import { z } from 'zod'
import { problem, problemSchema } from '../../utils/problem'
import { workspacePlugin } from '../../utils/workspace'

// Another member's view and another workspace's are the same answer as an unknown id (AC-43, AC-65, AC-13).
const notFound = () => problem(404, 'Saved view not found')
const duplicate = () => problem(409, 'A view with that name exists', { code: 'duplicate' })
const unknownTag = () =>
  problem(422, 'Invalid request', {
    code: 'unknown-tag',
    errors: [{ path: ['configuration', 'filters', 'tagIds'], message: 'Invalid value' }],
  })

const problems = { 401: problemSchema, 403: problemSchema }

// A stored tag id is checked again on every read: a tag deleted since the save, or one that is not this workspace's,
// is dropped before the view leaves. A filter that held only such ids loses the key rather than keep an empty list.
const withKnownTags = async (db: Database, scope: Scope, views: SavedViewResponse[]): Promise<SavedViewResponse[]> => {
  if (!views.some((view) => view.configuration.filters.tagIds?.length)) return views
  const known = new Set((await listTags(db, scope)).map((tag) => tag.id))
  return views.map((view) => {
    const { tagIds, ...rest } = view.configuration.filters
    if (!tagIds?.length) return view
    const kept = tagIds.filter((id) => known.has(id))
    return {
      ...view,
      configuration: { ...view.configuration, filters: kept.length > 0 ? { ...rest, tagIds: kept } : rest },
    }
  })
}

/**
 * A member's own named views of a collection (AC-43, AC-65). Every route is scoped to the session's user, so a view of
 * another member answers as if it did not exist. A view only stores a configuration; the list screens apply it.
 */
export const savedViewsModule = (db: Database, auth: Auth) =>
  new Elysia({ prefix: '/saved-views', detail: { tags: ['saved-views'] } })
    .use(workspacePlugin(db, auth))
    .get(
      '',
      async ({ userId, organizationId, query }) => {
        const scope = { userId, organizationId }
        return withKnownTags(db, scope, await listSavedViews(db, scope, query.collection))
      },
      {
        workspace: true,
        query: listSavedViewsQuery,
        response: { 200: z.array(savedViewResponse), ...problems, 422: problemSchema },
        detail: { summary: "The caller's saved views of a collection", operationId: 'listSavedViews' },
      },
    )
    .post(
      '',
      async ({ userId, organizationId, body, set, status }) => {
        const scope = { userId, organizationId }
        // The tag ids are the client's: only ids of this workspace's catalog are kept, never another workspace's.
        const tagIds = body.configuration.filters.tagIds
        if (tagIds && tagIds.length > 0) {
          const known = new Set((await listTags(db, scope)).map((tag) => tag.id))
          if (!tagIds.every((id) => known.has(id))) return status(422, unknownTag())
        }
        const created = await createSavedView(db, scope, body)
        if (created === 'duplicate') return status(409, duplicate())
        set.headers.location = `/saved-views/${created.id}`
        return status(201, created)
      },
      {
        workspace: true,
        body: createSavedViewBody,
        response: { 201: savedViewResponse, ...problems, 409: problemSchema, 422: problemSchema },
        detail: { summary: 'Save a view of a collection', operationId: 'createSavedView' },
      },
    )
    .patch(
      '/:id',
      async ({ userId, organizationId, params: { id }, body, status }) => {
        const scope = { userId, organizationId }
        const outcome = await renameSavedView(db, scope, id, body)
        if (outcome === 'not-found') return status(404, notFound())
        if (outcome === 'duplicate') return status(409, duplicate())
        const [view] = await withKnownTags(db, scope, [outcome])
        return status(200, view ?? outcome)
      },
      {
        workspace: true,
        params: savedViewParams,
        body: renameSavedViewBody,
        response: { 200: savedViewResponse, ...problems, 404: problemSchema, 409: problemSchema, 422: problemSchema },
        detail: { summary: 'Rename a saved view (its owner)', operationId: 'renameSavedView' },
      },
    )
    .delete(
      '/:id',
      async ({ userId, organizationId, params: { id }, status }) => {
        const outcome = await deleteSavedView(db, { userId, organizationId }, id)
        if (outcome === 'not-found') return status(404, notFound())
        return status(204, undefined)
      },
      {
        workspace: true,
        params: savedViewParams,
        response: { 204: t.Void(), ...problems, 404: problemSchema },
        detail: { summary: 'Delete a saved view (its owner)', operationId: 'deleteSavedView' },
      },
    )
