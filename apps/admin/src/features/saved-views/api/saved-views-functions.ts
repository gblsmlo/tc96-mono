import { createServerFn } from '@tanstack/react-start'
import { getRequestHeader } from '@tanstack/react-start/server'
import type { SavedViewResponse } from '@tc96/saved-views/contract'
import {
  createSavedViewInput,
  listSavedViewsQuery,
  renameSavedViewInput,
  savedViewParams,
} from '@tc96/saved-views/contract/query'
import { z } from 'zod'
import { type Settled, settle } from '../../core'
import { createApiClient, serverEnv } from '../../core/server'

// The saved views' server functions (ADR-0005 §5). Each validates its own input with the contract's table-free
// schemas (ADR-0006), builds the api client with the request's cookie and answers `Settled`. The api scopes every call
// to the session's user, so another member's view answers 404 (AC-43, AC-65). The barrel exports none of them.

const client = () => createApiClient(getRequestHeader('cookie'), serverEnv().API_URL)

/** The caller's own views of one collection. */
export const listSavedViewsFn = createServerFn({ method: 'GET' })
  .validator(listSavedViewsQuery)
  .handler(async ({ data }): Promise<Settled<SavedViewResponse[]>> =>
    settle(await client()['saved-views'].get({ query: data })),
  )

export const createSavedViewFn = createServerFn({ method: 'POST' })
  .validator(createSavedViewInput)
  .handler(async ({ data }): Promise<Settled<SavedViewResponse>> => settle(await client()['saved-views'].post(data)))

export const renameSavedViewFn = createServerFn({ method: 'POST' })
  .validator(z.object({ id: savedViewParams.shape.id, changes: renameSavedViewInput }))
  .handler(async ({ data }): Promise<Settled<SavedViewResponse>> =>
    settle(await client()['saved-views']({ id: data.id }).patch(data.changes)),
  )

/** Deletes a view; the api answers 204, so the data is `null`. */
export const deleteSavedViewFn = createServerFn({ method: 'POST' })
  .validator(savedViewParams)
  .handler(async ({ data }): Promise<Settled<null>> => {
    const result = settle(await client()['saved-views']({ id: data.id }).delete())
    return result.ok ? { ok: true, data: null } : result
  })
