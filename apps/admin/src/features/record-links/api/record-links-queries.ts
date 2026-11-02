import { queryOptions } from '@tanstack/react-query'
import type { LinkTarget } from '../lib/target'
import { type RecordLinksApi, serverRecordLinksApi } from './record-links-api'
import { recordLinksKeys } from './record-links-keys'

/**
 * One `queryOptions` per read. Freshness is the client's default 30 000 ms: a link appears when a teammate makes one,
 * and every write of this group invalidates both ends' lists. A hidden record is `null`, not an error (TSQ-BASE-04).
 */
export const recordLinksQueries = {
  record: (target: LinkTarget, api: RecordLinksApi = serverRecordLinksApi) =>
    queryOptions({ queryKey: recordLinksKeys.record(target), queryFn: () => api.list(target) }),
  /** The picker's search. Every input of the call is in the key (TSQ-BASE-03). */
  candidates: (type: LinkTarget['type'], search: string, api: RecordLinksApi = serverRecordLinksApi) =>
    queryOptions({
      queryKey: recordLinksKeys.candidates(type, search),
      queryFn: () => api.candidates(type, search),
    }),
}
