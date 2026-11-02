import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { CreateLinkInput } from '@tc96/documents/contract/query'
import type { DocumentTarget } from '../lib/target'
import { useDocumentsApi } from './documents-api'
import { ACTIVITY_KEY_ROOT, documentKeys } from './documents-keys'
import { uploadDocumentFile } from './upload-document-file'

// Every write returns the invalidation's Promise, so the mutation stays pending until the group shows what the api
// now holds (TSQ-MUT-02). A document changes its target's list, and its events land on the target's trail (AC-61), so
// each write refreshes that list and the activity, and leaves every other target's documents alone (TSQ-MUT-07).

/** Attaches a link: available on creation (AC-35), and it needs no storage. */
export function useAttachLink(target: DocumentTarget) {
  const api = useDocumentsApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: Pick<CreateLinkInput, 'name' | 'url'>) => api.attachLink({ kind: 'link', target, ...input }),
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: documentKeys.list(target) }),
        queryClient.invalidateQueries({ queryKey: ACTIVITY_KEY_ROOT }),
      ]),
  })
}

/**
 * Uploads a file: reserve, PUT, confirm. It settles by invalidating even on a failure, because a reserve that was
 * followed by a failed PUT left a pending row the list may show.
 */
export function useUploadFile(target: DocumentTarget) {
  const api = useDocumentsApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (file: File) => uploadDocumentFile(file, target, api),
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: documentKeys.list(target) }),
        queryClient.invalidateQueries({ queryKey: ACTIVITY_KEY_ROOT }),
      ]),
  })
}
