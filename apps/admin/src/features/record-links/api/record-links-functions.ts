import { createServerFn } from '@tanstack/react-start'
import { getRequestHeader } from '@tanstack/react-start/server'
import { createRecordLinkInput, recordLinkParams } from '@tc96/links/contract/query'
import { LINKABLE_TYPES, recordRef } from '@tc96/records/contract/query'
import { z } from 'zod'
import { type Settled, settle, settleRead } from '../../core'
import { type ApiClient, createApiClient, serverEnv } from '../../core/server'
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

type CandidateReader = (api: ApiClient, search: string) => Promise<Settled<{ id: number; title: string }[]>>

// One reader per registry type, exhaustive over `LINKABLE_TYPES`: a type added there fails to compile until it has one.
// A task by the api's own search; an agenda entry by title within a window around today (the agenda has no text search).
const candidateReaders = {
  task: async (api, search) => {
    const result = settle(
      await api.tasks.get({ query: { archived: 'exclude', limit: 25, offset: 0, q: search || undefined } }),
    )
    return result.ok ? { ok: true, data: result.data.items } : result
  },
  agenda_entry: async (api, search) => {
    const now = Date.now()
    const result = settle(
      await api.agenda.get({
        query: { from: new Date(now - 90 * DAY).toISOString(), to: new Date(now + 365 * DAY).toISOString() },
      }),
    )
    if (!result.ok) return result
    const needle = search.toLowerCase()
    return {
      ok: true,
      data: result.data.items.filter(({ title }) => title.toLowerCase().includes(needle)).slice(0, 25),
    }
  },
} as const satisfies Record<(typeof LINKABLE_TYPES)[number], CandidateReader>

/** The records the picker offers for one type, as `{ type, id, title }`. */
export const listLinkCandidatesFn = createServerFn({ method: 'GET' })
  .validator(candidatesInput)
  .handler(async ({ data }): Promise<Settled<LinkCandidate[]>> => {
    const result = await candidateReaders[data.type](client(), data.search)
    if (!result.ok) return result
    return { ok: true, data: result.data.map(({ id, title }): LinkCandidate => ({ type: data.type, id, title })) }
  })
