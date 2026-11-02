import { queryOptions } from '@tanstack/react-query'
import type { DocumentTarget } from '../lib/target'
import { documentKeys } from './documents-keys'
import { type DocumentsApi, serverDocumentsApi } from './documents-api'

/**
 * One `queryOptions` per read. Freshness is the client's default 30 000 ms: a document appears when a teammate
 * attaches one, and every write of this group invalidates its target's list. A hidden target is `null`, not an error
 * (TSQ-BASE-04).
 */
export const documentQueries = {
  list: (target: DocumentTarget, api: DocumentsApi = serverDocumentsApi) =>
    queryOptions({ queryKey: documentKeys.list(target), queryFn: () => api.list(target) }),
}
