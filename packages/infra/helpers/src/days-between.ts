import type { CalendarDate } from './calendar-date'

const DAY_MS = 86_400_000

/** Whole calendar days from `from` to `to`: negative when `to` is earlier. */
export const daysBetween = (from: CalendarDate, to: CalendarDate) =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS)
