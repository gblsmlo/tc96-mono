import { queryOptions } from '@tanstack/react-query'
import { unwrap } from '../../core'
import type { AgendaWindow } from '../config/calendar'
import { getAgendaEntryFn, listAgendaFn } from './agenda-functions'
import { agendaKeys } from './agenda-keys'

/**
 * The entries of a window. The default `staleTime` (30 s) applies, so a window the loader warmed is not refetched on
 * mount (TSQ-CACHE-01); a write that changes an entry invalidates `agendaKeys.lists()`.
 */
export const agendaListQueryOptions = (window: AgendaWindow) =>
  queryOptions({
    queryKey: agendaKeys.list(window),
    queryFn: async () => unwrap(await listAgendaFn({ data: window })),
  })

/** One entry, cancelled included. Absent (404) is `null`, which the route turns into its not-found surface (TSQ-BASE-04). */
export const agendaEntryQueryOptions = (id: number) =>
  queryOptions({
    queryKey: agendaKeys.detail(id),
    queryFn: async () => unwrap(await getAgendaEntryFn({ data: { id } })),
  })
