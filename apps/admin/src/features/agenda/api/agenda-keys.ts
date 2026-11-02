import type { AgendaWindow } from '../config/calendar'

/**
 * The agenda's query keys, all rooted at `['agenda']` (ADR-0005 §3). Every input a server function receives is in
 * its key: the window for the list, the id for an entry. No key carries the workspace, which the session decides.
 * Only this file builds keys under the root; another feature imports the factory through the barrel.
 */
export const agendaKeys = {
  all: ['agenda'] as const,
  lists: () => [...agendaKeys.all, 'list'] as const,
  list: (window: AgendaWindow) => [...agendaKeys.lists(), window] as const,
  details: () => [...agendaKeys.all, 'detail'] as const,
  detail: (id: number) => [...agendaKeys.details(), id] as const,
}
