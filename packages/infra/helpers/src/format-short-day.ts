import type { CalendarDate } from './calendar-date'

/** `14 nov`, or `14 nov 2025` when the year is not today's; `monthLabels` holds the twelve month names. */
export function formatShortDay(day: CalendarDate, today: CalendarDate, monthLabels: readonly string[]) {
  const [year = '', month = '1', date = '1'] = day.split('-')
  const label = `${Number(date)} ${monthLabels[Number(month) - 1]}`
  return year === today.slice(0, 4) ? label : `${label} ${year}`
}
