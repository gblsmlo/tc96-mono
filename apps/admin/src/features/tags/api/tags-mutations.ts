import { type QueryClient, useMutation, useQueryClient } from '@tanstack/react-query'
import type { TagResponse } from '@tc96/tags/contract'
import type { CreateTagInput, UpdateTagInput } from '@tc96/tags/contract/query'
import { unwrap } from '../../core'
import { createTagFn, removeTagFn, updateTagFn } from './tags-functions'
import { tagsKeys } from './tags-keys'

export type CreateTag = (input: CreateTagInput) => Promise<TagResponse>
export type UpdateTag = (input: { id: number; changes: UpdateTagInput }) => Promise<TagResponse>
export type RemoveTag = (input: { id: number }) => Promise<unknown>

/** Writes the cached list through `change` (immutably, and only when it is cached: TSQ-MUT-08, -09). */
function writeList(queryClient: QueryClient, change: (tags: TagResponse[]) => TagResponse[]) {
  queryClient.setQueryData<TagResponse[]>(tagsKeys.list(), (tags) => (tags ? change(tags) : tags))
}

/**
 * A catalog write changes the catalog and the tags the records carry (a rename, a recolor or a removal shows on every
 * record that holds the tag), so the feature's lists and its per-record sets are marked stale (TSQ-MUT-07).
 */
const invalidateCatalog = (queryClient: QueryClient) =>
  Promise.all([
    queryClient.invalidateQueries({ queryKey: tagsKeys.lists() }),
    queryClient.invalidateQueries({ queryKey: tagsKeys.records() }),
  ])

/** Create: the new tag joins the list at once, and the list is refetched. The callback returns the invalidation. */
export function useCreateTag(create: CreateTag = async (data) => unwrap(await createTagFn({ data }))) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: create,
    onSuccess: (tag) => {
      writeList(queryClient, (tags) => [...tags, tag])
      return invalidateCatalog(queryClient)
    },
  })
}

/** Rename or recolor: the api answers the tag in full, which replaces the row. */
export function useUpdateTag(
  update: UpdateTag = async ({ id, changes }) => unwrap(await updateTagFn({ data: { id, changes } })),
) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: update,
    onSuccess: (tag) => {
      writeList(queryClient, (tags) => tags.map((current) => (current.id === tag.id ? tag : current)))
      return invalidateCatalog(queryClient)
    },
  })
}

/** Remove: the row leaves the list at once; the variables name which one. */
export function useRemoveTag(remove: RemoveTag = async ({ id }) => unwrap(await removeTagFn({ data: { id } }))) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: remove,
    onSuccess: (_result, { id }) => {
      writeList(queryClient, (tags) => tags.filter((tag) => tag.id !== id))
      return invalidateCatalog(queryClient)
    },
  })
}
