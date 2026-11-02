import { queryOptions } from '@tanstack/react-query'
import { type SavedViewCollection, type SavedViewsApi, serverSavedViewsApi } from './saved-views-api'
import { savedViewsKeys } from './saved-views-keys'

/**
 * One `queryOptions` per read. Freshness is the client's default 30 000 ms: a view changes only when its owner saves,
 * renames or deletes it, and each of those writes invalidates its own collection's list (TSQ-CACHE-01).
 */
export const savedViewsQueries = {
  list: (collection: SavedViewCollection, api: SavedViewsApi = serverSavedViewsApi) =>
    queryOptions({ queryKey: savedViewsKeys.list(collection), queryFn: () => api.list(collection) }),
}
