import { z } from 'zod'
import { isMonth } from '../config/calendar'

/**
 * The agenda route's search: the month on screen, `YYYY-MM`, and the tag the entries are filtered by, a tag id. Absent
 * means the current month and every entry, and an invalid value is treated as absent, so a mistyped URL still opens
 * the agenda (TSR-SEARCH-03). The URL owns both (REACT-PAT-10).
 */
export const agendaSearch = z.object({
  month: z.string().refine(isMonth).optional().catch(undefined),
  tag: z.coerce.number().int().positive().optional().catch(undefined),
})

export type AgendaSearch = z.infer<typeof agendaSearch>

/** The id of a path segment, or `null` when it is not a record id: the route then answers not-found (AC-47). */
export const parseRecordId = (raw: string): number | null => (/^[1-9]\d{0,9}$/.test(raw) ? Number(raw) : null)
