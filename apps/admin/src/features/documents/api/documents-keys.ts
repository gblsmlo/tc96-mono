import type { DocumentTarget } from '../lib/target'

/**
 * The cache keys of the documents group, all rooted `['documents']`. The list key holds the whole target (type and
 * id), the only input of the server function that fills it, and no key holds a slug or an organization id: the api
 * reads the workspace from the session, and logout clears the client (ADR-0005 §3).
 */
export const documentKeys = {
  all: ['documents'] as const,
  lists: () => [...documentKeys.all, 'list'] as const,
  list: (target: DocumentTarget) => [...documentKeys.lists(), target.type, target.id] as const,
}

/**
 * The root of the activity trail's keys. A document's events are written on its target's trail (AC-61), so a write
 * here makes the trail stale; the activity feature (L4h) owns the keys under this root, and invalidating the whole
 * root covers whatever shape it gives them.
 */
export const ACTIVITY_KEY_ROOT = ['activity'] as const
