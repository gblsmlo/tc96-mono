import { formatDate, parseDayOrInstant, parseIsoDate, serializeIsoDay } from '@tc96/ui/helpers/date'

export function formatDateProperty(
  value: string | null,
  fallback: string,
  locale: string,
  timeZone: string | undefined,
): string {
  const date = parseDayOrInstant(value)
  return date ? formatDate(date, 'day', { locale, timeZone }) : fallback
}

export function parseDatePropertyValue(value: string | null): Date | null {
  return parseIsoDate(value)
}

export function serializeDatePropertyValue(date: Date): string {
  return serializeIsoDay(date)
}
