import type { ActivityTarget } from '../lib/target'

/**
 * The activity trail's query keys, all rooted `['activity']` (ADR-0005 §3). A trail is read by the record it belongs
 * to, so the key holds the whole subject (type and id), the only input of the server function that fills it; no key
 * carries a slug nor a workspace id. Another feature whose write changes a record imports this factory through the
 * barrel to refresh that record's trail (ADR-0005 §4).
 */
export const activityKeys = {
  all: ['activity'] as const,
  record: (target: ActivityTarget) => [...activityKeys.all, target.type, target.id] as const,
}
