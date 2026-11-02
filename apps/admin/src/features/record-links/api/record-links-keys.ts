import type { LinkTarget } from '../lib/target'

/**
 * The links group's query keys, all rooted `['record-links']` (ADR-0005 §3). A link shows from both ends, so each end
 * has its own list, keyed by the whole record (type and id), the only input of the server function that fills it. No
 * key carries a slug nor a workspace id; another feature imports the factory through the barrel.
 */
export const recordLinksKeys = {
  all: ['record-links'] as const,
  record: (target: LinkTarget) => [...recordLinksKeys.all, target.type, target.id] as const,
  /** What the picker offers: the type and the search text are its inputs. */
  candidates: (type: LinkTarget['type'], search: string) =>
    [...recordLinksKeys.all, 'candidates', type, search] as const,
}
