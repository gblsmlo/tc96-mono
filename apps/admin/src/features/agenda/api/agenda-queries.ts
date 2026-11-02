import { queryOptions } from '@tanstack/react-query'
import { unwrap } from '../../core'
import type { AgendaListQuery, AgendaWindow } from '../config/calendar'
import { getAgendaEntryFn, listAgendaFn } from './agenda-functions'
import { agendaKeys } from './agenda-keys'

/**
 * The entries of a window, only those carrying `tag` when one is given. The default `staleTime` (30 s) applies, so a
 * window the loader warmed is not refetched on mount (TSQ-CACHE-01); a write that changes an entry invalidates
 * `agendaKeys.lists()`, every filter's list included. The tag is in the key only when set, so the unfiltered list
 * keeps its key.
 */
export const agendaListQueryOptions = (window: AgendaWindow, tag?: number) => {
  const query: AgendaListQuery = tag === undefined ? window : { ...window, tag }
  return queryOptions({
    queryKey: agendaKeys.list(query),
    queryFn: async () => unwrap(await listAgendaFn({ data: query })),
  })
}

/** One entry, cancelled included. Absent (404) is `null`, which the route turns into its not-found surface (TSQ-BASE-04). */
export const agendaEntryQueryOptions = (id: number) =>
  queryOptions({
    queryKey: agendaKeys.detail(id),
    queryFn: async () => unwrap(await getAgendaEntryFn({ data: { id } })),
  })
