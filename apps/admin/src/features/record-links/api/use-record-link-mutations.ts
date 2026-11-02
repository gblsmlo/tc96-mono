import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { RecordLinkResponse } from '@tc96/links/contract'
import type { LinkTarget } from '../lib/target'
import { useRecordLinksApi } from './record-links-api'
import { recordLinksKeys } from './record-links-keys'

// A link lives on both records, so each write refreshes the list of both ends and nothing else (TSQ-MUT-07). Every
// write returns the invalidation's Promise, so the mutation stays pending until the group shows what the api now holds
// (TSQ-MUT-02). It settles by invalidating even on a failure: a refused create may have raced a teammate's own link.

/** Links the group's record to another: the list of the other end changes too. */
export function useCreateRecordLink(target: LinkTarget) {
  const api = useRecordLinksApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (other: LinkTarget) => api.create({ from: target, to: other }),
    onSettled: (_link, _error, other) =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: recordLinksKeys.record(target) }),
        queryClient.invalidateQueries({ queryKey: recordLinksKeys.record(other) }),
      ]),
  })
}

/** Removes a link from both records: the link names its other end. */
export function useRemoveRecordLink(target: LinkTarget) {
  const api = useRecordLinksApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (link: RecordLinkResponse) => api.remove(link.id),
    onSettled: (_data, _error, link) =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: recordLinksKeys.record(target) }),
        queryClient.invalidateQueries({
          queryKey: recordLinksKeys.record({ type: link.other.type, id: link.other.id }),
        }),
      ]),
  })
}
