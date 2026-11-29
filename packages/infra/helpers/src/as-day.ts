import type { CalendarDate } from './calendar-date'

// Eden parses a `YYYY-MM-DD` answer into a Date at UTC midnight; the contract keeps the day as text.
export const asDay = (value: string | Date): CalendarDate =>
  value instanceof Date ? value.toISOString().slice(0, 10) : value
