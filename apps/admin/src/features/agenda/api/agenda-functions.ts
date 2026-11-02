import { createServerFn } from '@tanstack/react-start'
import { getRequestHeader } from '@tanstack/react-start/server'
import type { AgendaResponse } from '@tc96/agenda/contract'
import { agendaParams, createAgendaInput, listAgendaQuery, updateAgendaInput } from '@tc96/agenda/contract/query'
import { z } from 'zod'
import { type Settled, settle, settleRead } from '../../core'
import { createApiClient, serverEnv } from '../../core/server'

// The agenda's server functions: the admin's only door to the api for agenda data (ADR-0005 §5). Each validates its
// own input with the contract's table-free schemas (ADR-0006), builds the server-only Eden client from the request's
// cookie, and answers a `Settled` so `status` and `errors` reach the browser intact. The barrel exports none of them.

const client = () => createApiClient(getRequestHeader('cookie'), serverEnv().API_URL)

/** The entries that overlap a window, cancelled ones included, only those carrying `tag` when one is given. */
export const listAgendaFn = createServerFn({ method: 'GET' })
  .validator(listAgendaQuery)
  .handler(async ({ data }): Promise<Settled<AgendaResponse[]>> => {
    const result = settle(await client().agenda.get({ query: { from: data.from, to: data.to, tag: data.tag } }))
    return result.ok ? { ok: true, data: result.data.items } : result
  })

/** One entry, cancelled included; `null` when the api says 404. */
export const getAgendaEntryFn = createServerFn({ method: 'GET' })
  .validator(agendaParams)
  .handler(async ({ data }): Promise<Settled<AgendaResponse | null>> =>
    settleRead(await client().agenda({ id: data.id }).get()),
  )

export const createAgendaEntryFn = createServerFn({ method: 'POST' })
  .validator(createAgendaInput)
  .handler(async ({ data }): Promise<Settled<AgendaResponse>> => settle(await client().agenda.post(data)))

export const updateAgendaEntryFn = createServerFn({ method: 'POST' })
  .validator(z.object({ id: agendaParams.shape.id, changes: updateAgendaInput }))
  .handler(async ({ data }): Promise<Settled<AgendaResponse>> =>
    settle(await client().agenda({ id: data.id }).patch(data.changes)),
  )

export const cancelAgendaEntryFn = createServerFn({ method: 'POST' })
  .validator(agendaParams)
  .handler(async ({ data }): Promise<Settled<AgendaResponse>> =>
    settle(await client().agenda({ id: data.id }).cancel.post()),
  )
