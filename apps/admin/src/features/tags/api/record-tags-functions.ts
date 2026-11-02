import { createServerFn } from '@tanstack/react-start'
import { getRequestHeader } from '@tanstack/react-start/server'
import type { TagResponse } from '@tc96/tags/contract'
import { recordTagsInput } from '@tc96/tags/contract/query'
import { TAGGABLE_RECORD_TYPES } from '@tc96/records/contract/query'
import { z } from 'zod'
import { type Settled, settle, settleRead } from '../../core'
import { createApiClient, serverEnv } from '../../core/server'

// The record-tags server functions (ADR-0005 §5): what a task or an agenda entry carries, and the write that sets the
// whole set. Each validates its own input with the contract's table-free schemas (ADR-0006); the api decides who reads
// the record. The barrel exports none of it.

const client = () => createApiClient(getRequestHeader('cookie'), serverEnv().API_URL)

const taggedRecord = z.object({ type: z.enum(TAGGABLE_RECORD_TYPES), id: z.number().int().positive() })

/** The tags a record carries: the task's or the agenda entry's own answer holds them. `null` when the api says 404. */
export const getRecordTagsFn = createServerFn({ method: 'GET' })
  .validator(taggedRecord)
  .handler(async ({ data }): Promise<Settled<TagResponse[] | null>> => {
    if (data.type === 'task') {
      const result = settleRead(await client().tasks({ id: data.id }).get())
      return result.ok ? { ok: true, data: result.data?.tags ?? null } : result
    }
    const result = settleRead(await client().agenda({ id: data.id }).get())
    return result.ok ? { ok: true, data: result.data?.tags ?? null } : result
  })

/** Sets the whole set of a record's tags; the api answers the set it now holds. */
export const setRecordTagsFn = createServerFn({ method: 'POST' })
  .validator(z.object({ record: taggedRecord, tags: recordTagsInput }))
  .handler(async ({ data }): Promise<Settled<TagResponse[]>> =>
    settle(await client().records({ type: data.record.type })({ id: data.record.id }).tags.put(data.tags)),
  )
