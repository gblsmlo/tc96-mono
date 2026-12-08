import { type DateFormatOptions, formatDate as formatDateValue, parseDayOrInstant } from '@tc96/ui/helpers/date'

export function toStringValue(value: unknown): string {
  if (value === null || value === undefined) return ''
  return String(value)
}

export function formatDate(value: unknown, options: DateFormatOptions = {}): string {
  if (!value) return ''
  const date = parseDayOrInstant(value)
  return date ? formatDateValue(date, 'date', options) : toStringValue(value)
}
