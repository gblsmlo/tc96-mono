import { dayOffsetInTimeZone, formatDate, formatRelativeDay, parseDayOrInstant } from '@tc96/ui/helpers/date'
import { toZonedDateTime } from '@tc96/ui/helpers/zoned-date-time'
import type { ChecklistDueStatus } from './variants'

export function calendarDayOffset(value: string | null | undefined, now: Date, timeZone: string): number | null {
  const due = parseDayOrInstant(value)
  if (!due) return null
  if (due instanceof Date) return dayOffsetInTimeZone(now, due, timeZone)
  const today = toZonedDateTime(now, timeZone).date
  return (Date.UTC(due.year, due.month - 1, due.day) - Date.UTC(today.year, today.month - 1, today.day)) / 86_400_000
}

export function dueStatus(dayOffset: number | null): ChecklistDueStatus {
  if (dayOffset === null || dayOffset > 0) return 'upcoming'
  return dayOffset < 0 ? 'overdue' : 'today'
}

export function formatChecklistDueDate(
  value: string | null,
  locale: string,
  timeZone: string,
  dayOffset: number | null,
): string {
  if (dayOffset !== null && Math.abs(dayOffset) <= 1) return formatRelativeDay(dayOffset, locale)
  const due = parseDayOrInstant(value)
  return due ? formatDate(due, 'day', { locale, timeZone }) : 'No due date'
}
