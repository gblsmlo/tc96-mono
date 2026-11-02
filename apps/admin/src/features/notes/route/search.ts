import { z } from 'zod'

/** The notes route's search: the page, from 1. Absent or invalid is page 1 (TSR-SEARCH-03). */
export const notesSearch = z.object({ page: z.coerce.number().int().min(1).default(1).catch(1) })

export type NotesSearch = z.infer<typeof notesSearch>

/** The id of a path segment, or `null` when it is not a record id: the route then answers not-found (AC-47). */
export const parseRecordId = (raw: string): number | null => (/^[1-9]\d{0,9}$/.test(raw) ? Number(raw) : null)
