import { queryOptions } from '@tanstack/react-query'
import type { ActivityTarget } from '../lib/target'
import { type ActivityApi, serverActivityApi } from './activity-api'
import { activityKeys } from './activity-keys'

/**
 * One `queryOptions` per read. Freshness is the client's default 30 000 ms: an event appears when a teammate saves the
 * record, and every write of the record's own screen invalidates its trail (ADR-0005 §4). A hidden record is `null`,
 * not an error (TSQ-BASE-04).
 */
export const activityQueries = {
  record: (target: ActivityTarget, api: ActivityApi = serverActivityApi) =>
    queryOptions({ queryKey: activityKeys.record(target), queryFn: () => api.list(target) }),
}
