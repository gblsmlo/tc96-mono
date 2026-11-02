import type { RecordTagsTarget } from '../lib/target'

/**
 * The tag catalog's query keys, all rooted at `['tags']` (ADR-0005 §3). The catalog is the session's workspace's, so
 * the list takes no input and no key carries a slug nor a workspace id. A record's own tags are keyed by the whole
 * record (type and id), the only input of the call that reads them. Only this file builds keys under the root;
 * another feature that must refresh the catalog imports the factory through the barrel.
 */
export const tagsKeys = {
  all: ['tags'] as const,
  lists: () => [...tagsKeys.all, 'list'] as const,
  list: () => [...tagsKeys.lists()] as const,
  records: () => [...tagsKeys.all, 'record'] as const,
  record: (target: RecordTagsTarget) => [...tagsKeys.records(), target.type, target.id] as const,
}
