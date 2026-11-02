/**
 * The tag catalog's query keys, all rooted at `['tags']` (ADR-0005 §3). The catalog is the session's workspace's, so
 * the list takes no input and no key carries a slug nor a workspace id. Only this file builds keys under the root;
 * another feature that must refresh the catalog imports the factory through the barrel.
 */
export const tagsKeys = {
  all: ['tags'] as const,
  lists: () => [...tagsKeys.all, 'list'] as const,
  list: () => [...tagsKeys.lists()] as const,
}
