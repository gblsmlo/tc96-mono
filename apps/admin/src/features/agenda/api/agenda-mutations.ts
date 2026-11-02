import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { AgendaResponse } from '@tc96/agenda/contract'
import type { CreateAgendaInput, UpdateAgendaInput } from '@tc96/agenda/contract/query'
import { activityKeys } from '../../activity'
import { unwrap } from '../../core'
import { cancelAgendaEntryFn, createAgendaEntryFn, updateAgendaEntryFn } from './agenda-functions'
import { agendaKeys } from './agenda-keys'

export type CreateAgendaEntry = (input: CreateAgendaInput) => Promise<AgendaResponse>
export type UpdateAgendaEntry = (input: UpdateAgendaInput) => Promise<AgendaResponse>
export type CancelAgendaEntry = () => Promise<AgendaResponse>

/**
 * The create write. A new entry may fall in any window, so every list is invalidated; the callback returns the
 * invalidation so the mutation stays pending until the lists are fresh (TSQ-MUT-02). Navigation and toasts belong to
 * the `mutate` call (TSQ-MUT-03). The write is a parameter so a test can replace the server function.
 */
export function useCreateAgendaEntry(
  create: CreateAgendaEntry = async (data) => unwrap(await createAgendaEntryFn({ data })),
) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: create,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: agendaKeys.lists() }),
  })
}

/**
 * What a change to one entry leaves stale: the entry itself, which the api just answered in full (so it is written to
 * the cache and only marked stale, with no second request), and every list, since the entry may show in any window
 * (TSQ-MUT-07). The api's row is the truth, never the form's values.
 */
function useRefreshEntry(id: number) {
  const queryClient = useQueryClient()
  return (entry: AgendaResponse) => {
    queryClient.setQueryData(agendaKeys.detail(id), entry)
    return Promise.all([
      queryClient.invalidateQueries({ queryKey: agendaKeys.detail(id), refetchType: 'none' }),
      queryClient.invalidateQueries({ queryKey: agendaKeys.lists() }),
      queryClient.invalidateQueries({ queryKey: activityKeys.record({ type: 'agenda_entry', id }) }),
    ])
  }
}

export function useUpdateAgendaEntry(
  id: number,
  update: UpdateAgendaEntry = async (changes) => unwrap(await updateAgendaEntryFn({ data: { id, changes } })),
) {
  const refresh = useRefreshEntry(id)
  return useMutation({ mutationFn: update, onSuccess: refresh })
}

export function useCancelAgendaEntry(
  id: number,
  cancel: CancelAgendaEntry = async () => unwrap(await cancelAgendaEntryFn({ data: { id } })),
) {
  const refresh = useRefreshEntry(id)
  return useMutation({ mutationFn: cancel, onSuccess: refresh })
}
