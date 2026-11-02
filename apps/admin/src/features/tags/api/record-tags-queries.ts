import { queryOptions } from '@tanstack/react-query'
import type { RecordTagsTarget } from '../lib/target'
import { type RecordTagsApi, serverRecordTagsApi } from './record-tags-api'
import { tagsKeys } from './tags-keys'

/**
 * The picker's two reads. The catalog shares the settings screen's key and data, so the two never disagree. A record's
 * own tags are keyed by the record; the default `staleTime` (30 s) applies, and the picker's write puts the api's
 * answer in the cache. A hidden record is `null`, not an error (TSQ-BASE-04).
 */
export const recordTagsQueries = {
  catalog: (api: RecordTagsApi = serverRecordTagsApi) =>
    queryOptions({ queryKey: tagsKeys.list(), queryFn: () => api.catalog() }),
  record: (target: RecordTagsTarget, api: RecordTagsApi = serverRecordTagsApi) =>
    queryOptions({ queryKey: tagsKeys.record(target), queryFn: () => api.current(target) }),
}
