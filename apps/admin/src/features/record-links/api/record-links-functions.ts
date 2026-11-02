import { createServerFn } from '@tanstack/react-start'
import { getRequestHeader } from '@tanstack/react-start/server'
import { createRecordLinkInput, recordLinkParams } from '@tc96/links/contract/query'
import { LINKABLE_TYPES, recordRef } from '@tc96/records/contract/query'
import { z } from 'zod'
import { createApiClient, type Settled, serverEnv, settle, settleRead } from '../../core'
import type { LinkCandidate } from '../lib/target'

// The links group's server functions (ADR-0005 §5). Each validates its own input with the contract's table-free
// schemas (ADR-0006), builds the api client with the request's cookie and answers `Settled`. The api decides who reads
// both ends and who may link; the barrel exports none of it.

const client = () => createApiClient(getRequestHeader('cookie'), serverEnv().API_URL)

/** The links of a task or an agenda entry, as seen from it; `null` when the api says 404. */
export const listRecordLinksFn = createServerFn({ method: 'GET' })
  .validator(recordRef)
  .handler(async ({ data }) => settleRead(await client().records({ type: data.type })({ id: data.id }).links.get()))

export const createRecordLinkFn = createServerFn({ method: 'POST' })
  .validator(createRecordLinkInput)
  .handler(async ({ data }) => settle(await client().links.post(data)))

/** Removes a link from both ends; the api answers 204, so the data is `null`. */
export const removeRecordLinkFn = createServerFn({ method: 'POST' })
  .validator(recordLinkParams)
  .handler(async ({ data }): Promise<Settled<null>> => {
    const result = settle(await client().links({ id: data.id }).delete())
    return result.ok ? { ok: true, data: null } : result
  })

const candidatesInput = z.object({
  type: z.enum(LINKABLE_TYPES),
  search: z.string().trim().max(200).default(''),
})

// An agenda list takes a window; the picker offers the entries from three months back to a year ahead.
const DAY = 24 * 60 * 60 * 1000

/**
 * The records the picker offers for one type, as `{ type, id, title }`: a task by the api's own search, an agenda
 * entry by title within a window around today (the agenda has no text search).
 */
export const listLinkCandidatesFn = createServerFn({ method: 'GET' })
  .validator(candidatesInput)
  .handler(async ({ data }): Promise<Settled<LinkCandidate[]>> => {
    if (data.type === 'task') {
      const result = settle(
        await client().tasks.get({ query: { archived: 'exclude', limit: 25, offset: 0, q: data.search || undefined } }),
      )
      if (!result.ok) return result
      return { ok: true, data: result.data.items.map(({ id, title }) => ({ type: 'task', id, title })) }
    }
    const now = Date.now()
    const result = settle(
      await client().agenda.get({
        query: { from: new Date(now - 90 * DAY).toISOString(), to: new Date(now + 365 * DAY).toISOString() },
      }),
    )
    if (!result.ok) return result
    const needle = data.search.toLowerCase()
    const entries = result.data.items
      .filter(({ title }) => title.toLowerCase().includes(needle))
      .slice(0, 25)
      .map(({ id, title }): LinkCandidate => ({ type: 'agenda_entry', id, title }))
    return { ok: true, data: entries }
  })
