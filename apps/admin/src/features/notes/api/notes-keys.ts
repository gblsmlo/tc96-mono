/** A page of the notes list: the two inputs the list server function receives. */
export type NotesPageQuery = { limit: number; offset: number }

/**
 * The notes' query keys, all rooted at `['notes']` (ADR-0005 §3). Every input a server function receives is in its
 * key: `limit` and `offset` for the list, the id for a note. No key carries the workspace, which the session decides.
 * Only this file builds keys under the root; another feature imports the factory through the barrel.
 */
export const notesKeys = {
  all: ['notes'] as const,
  lists: () => [...notesKeys.all, 'list'] as const,
  list: (query: NotesPageQuery) => [...notesKeys.lists(), query] as const,
  details: () => [...notesKeys.all, 'detail'] as const,
  detail: (id: number) => [...notesKeys.details(), id] as const,
}
