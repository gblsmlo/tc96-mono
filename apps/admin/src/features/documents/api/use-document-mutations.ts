import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { CreateLinkInput } from '@tc96/documents/contract/query'
import type { DocumentResponse } from '@tc96/documents/contract'
import { problemMessage, toProblem } from '../../core'
import { removeDocumentMessages } from '../config/messages'
import type { DocumentTarget } from '../lib/target'
import { useDocumentsApi } from './documents-api'
import { ACTIVITY_KEY_ROOT, documentKeys } from './documents-keys'
import { useRemovalNotice } from './removal-notice'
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
 * Removes a document its uploader attached (AC-63). It settles by invalidating the target's list and the activity:
 * the `document_removed` event lands on the target's trail (AC-61), and a refusal (404, 403) leaves a list that may
 * be out of date, so a failure refreshes too. The target comes from the document itself. A 404 ("already gone") goes to
 * the group's notice, set by the hook's own `onError`, which runs even after the refetch it triggers has unmounted the
 * row that asked (a callback passed to `mutate` would not).
 */
export function useRemoveDocument() {
  const api = useDocumentsApi()
  const queryClient = useQueryClient()
  const notice = useRemovalNotice()
  return useMutation({
    mutationFn: (document: Pick<DocumentResponse, 'id' | 'target'>) => api.remove(document.id),
    onMutate: () => notice?.(null),
    onError: (error) => {
      const problem = toProblem(error)
      if (problem.status === 404) notice?.(problemMessage(problem, removeDocumentMessages))
    },
    onSettled: (_data, _error, document) =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: documentKeys.list(document.target) }),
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
