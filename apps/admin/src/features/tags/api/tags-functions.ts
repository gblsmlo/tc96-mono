import { createServerFn } from '@tanstack/react-start'
import { getRequestHeader } from '@tanstack/react-start/server'
import type { TagResponse } from '@tc96/tags/contract'
import { createTagInput, tagParams, updateTagInput } from '@tc96/tags/contract/query'
import { z } from 'zod'
import { type Settled, settle } from '../../core'
import { createApiClient, serverEnv } from '../../core/server'

// The tag catalog's server functions (ADR-0005 §5). Each validates its own input with the contract's table-free
// schemas (ADR-0006); the api decides who may change the catalog (AC-39). The barrel exports none of them.

const client = () => createApiClient(getRequestHeader('cookie'), serverEnv().API_URL)

/** The workspace's tags; every member reads them. */
export const listTagsFn = createServerFn({ method: 'GET' }).handler(async (): Promise<Settled<TagResponse[]>> =>
  settle(await client().tags.get()),
)

export const createTagFn = createServerFn({ method: 'POST' })
  .validator(createTagInput)
  .handler(async ({ data }): Promise<Settled<TagResponse>> => settle(await client().tags.post(data)))

export const updateTagFn = createServerFn({ method: 'POST' })
  .validator(z.object({ id: tagParams.shape.id, changes: updateTagInput }))
  .handler(async ({ data }): Promise<Settled<TagResponse>> =>
    settle(await client().tags({ id: data.id }).patch(data.changes)),
  )

/** Removes a tag from the catalog and from its records; the api answers 204, so the data is `null`. */
export const removeTagFn = createServerFn({ method: 'POST' })
  .validator(tagParams)
  .handler(async ({ data }): Promise<Settled<null>> => {
    const result = settle(await client().tags({ id: data.id }).delete())
    return result.ok ? { ok: true, data: null } : result
  })
