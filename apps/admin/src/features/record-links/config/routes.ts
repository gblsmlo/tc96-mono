import type { LinkableType } from '../lib/target'

/** Where each linkable type opens: the other record's own page (AC-42). Exhaustive over the registry's list. */
export const linkedRecordRoutes = {
  task: '/$slug/tasks/$id',
  agenda_entry: '/$slug/agenda/$id',
} as const satisfies Record<LinkableType, string>
