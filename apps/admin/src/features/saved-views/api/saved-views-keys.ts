import type { SavedViewCollection } from './saved-views-api'

/**
 * The saved views' query keys, all rooted `['saved-views']` (ADR-0005 §3). A member's views are listed per collection,
 * the only input of the call, so the key is `['saved-views', collection]`; no key carries a slug, a workspace id or a
 * user id, which the session decides. A write refreshes its own collection's list and no other.
 */
export const savedViewsKeys = {
  all: ['saved-views'] as const,
  list: (collection: SavedViewCollection) => [...savedViewsKeys.all, collection] as const,
}
