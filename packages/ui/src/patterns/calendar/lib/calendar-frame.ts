import type { CalendarDate } from '@tc96/ui/helpers/calendar-date'
import { formatDate } from '@tc96/ui/helpers/date'

export const CALENDAR_VIEW_CLASS = 'flex h-full min-h-0 min-w-0 flex-col'

export const DEFAULT_CALENDAR_LOCALE = 'pt-BR'

export const DEFAULT_CALENDAR_WEEK_STARTS_ON = 0

export const CALENDAR_HOUR_LABELS: readonly string[] = Array.from(
  { length: 24 },
  (_, hour) => `${String(hour).padStart(2, '0')}:00`,
)

export type CalendarLabelFormatters = ReturnType<typeof createCalendarLabelFormatters>

export function createCalendarLabelFormatters(locale: string, timeZone: string) {
  const full = (date: CalendarDate) => formatDate(date, 'dateFull', { locale })

  return {
    fullDate: full,
    monthTitle: (date: CalendarDate) => formatDate(date, 'monthLong', { locale }),
    rangeTitle: (range: readonly CalendarDate[]) => {
      const first = range[0]
      const last = range[range.length - 1]
      if (!first || !last) return ''

      return range.length === 1 ? full(first) : `${full(first)} – ${full(last)}`
    },
    timeZoneLabel: (instant: Date) => formatDate(instant, 'timeZoneOffset', { locale, timeZone }),
    weekdayShort: (date: CalendarDate) => formatDate(date, 'weekday', { locale }),
  }
}

export function calendarDayNumberLabels(
  range: readonly CalendarDate[],
  labels: CalendarLabelFormatters,
): { label: string; weekday: string }[] {
  return range.map((date) => ({
    label: String(date.day),
    weekday: labels.weekdayShort(date),
  }))
}
