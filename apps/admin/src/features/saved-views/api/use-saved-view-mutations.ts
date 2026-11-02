import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { CreateSavedViewInput } from '@tc96/saved-views/contract/query'
import { type SavedViewCollection, useSavedViewsApi } from './saved-views-api'
import { savedViewsKeys } from './saved-views-keys'

// A view belongs to one collection, so every write settles by invalidating that collection's list and nothing else
// (TSQ-MUT-07). The callback returns the invalidation's Promise, so the mutation stays pending until the picker shows
// what the api now holds (TSQ-MUT-02). It settles even on a failure: a refused rename or a delete of a view that is
// already gone leaves the list the api knows, not the one on screen.

export function useSavedViewMutations(collection: SavedViewCollection) {
  const api = useSavedViewsApi()
  const queryClient = useQueryClient()
  const refresh = () => queryClient.invalidateQueries({ queryKey: savedViewsKeys.list(collection) })

  const create = useMutation({
    mutationFn: (input: CreateSavedViewInput) => api.create(input),
    onSettled: refresh,
  })
  const rename = useMutation({
    mutationFn: (variables: { id: number; name: string }) => api.rename(variables.id, { name: variables.name }),
    onSettled: refresh,
  })
  const remove = useMutation({
    mutationFn: (id: number) => api.remove(id),
    onSettled: refresh,
  })
  return { create, rename, remove }
}
