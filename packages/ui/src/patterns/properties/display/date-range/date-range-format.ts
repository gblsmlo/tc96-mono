import type { DateRange } from '@daypicker/react'
import { calendarDateFromDate } from '@tc96/ui/helpers/calendar-date'
import { formatDate, formatDateRange, isValidDate } from '@tc96/ui/helpers/date'
import { type DateRangePropertyLabels, defaultPropertyLabels } from '../../shared/property-labels'

export function formatDateRangeProperty(
  value: DateRange | undefined,
  fallback: string,
  locale: string,
  {
    from: fromLabel = defaultPropertyLabels.dateRange.from,
    until: untilLabel = defaultPropertyLabels.dateRange.until,
  }: Readonly<Partial<Pick<DateRangePropertyLabels, 'from' | 'until'>>> = {},
): string {
  const from = formatEnd(value?.from, locale)
  const to = formatEnd(value?.to, locale)

  if (value?.from && value.to && from && to)
    return formatDateRange(calendarDateFromDate(value.from), calendarDateFromDate(value.to), 'day', { locale })
  if (from) return `${fromLabel} ${from}`
  if (to) return `${untilLabel} ${to}`
  return fallback
}

function formatEnd(date: Date | undefined, locale: string): string | null {
  return isValidDate(date) ? formatDate(calendarDateFromDate(date), 'day', { locale }) : null
}
