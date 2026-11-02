import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { TagResponse } from '@tc96/tags/contract'
import type { RecordTagsTarget } from '../lib/target'
import { useRecordTagsApi } from './record-tags-api'
import { tagsKeys } from './tags-keys'

/**
 * Sets the whole set of a record's tags. The api answers the set it now holds, which is written to the record's key
 * and only marked stale, with no second request: the api's row is the truth, never the picker's checkboxes. The
 * callback returns the invalidation so the mutation stays pending until the cache is settled (TSQ-MUT-02), and it
 * touches no other key (TSQ-MUT-07).
 */
export function useSetRecordTags(target: RecordTagsTarget) {
  const api = useRecordTagsApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (tagIds: number[]) => api.set(target, tagIds),
    onSuccess: (tags) => {
      queryClient.setQueryData<TagResponse[]>(tagsKeys.record(target), tags)
      return queryClient.invalidateQueries({ queryKey: tagsKeys.record(target), refetchType: 'none' })
    },
  })
}
