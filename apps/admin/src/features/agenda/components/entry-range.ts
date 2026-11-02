import { formatDate, formatDateTime } from '../config/calendar'

/** When an entry happens: the day, or the days, for an all-day entry; the start and the end otherwise. */
export function formatEntryRange(entry: { startsAt: Date; endsAt: Date; isAllDay: boolean }): string {
  if (entry.isAllDay) {
    const start = formatDate(entry.startsAt)
    const end = formatDate(entry.endsAt)
    return start === end ? `${start}, dia inteiro` : `${start} a ${end}`
  }
  return `${formatDateTime(entry.startsAt)} a ${formatDateTime(entry.endsAt)}`
}
