import type { CalendarDate } from './calendar-date'
import { toZonedDateTime } from './zoned-date-time'

/**
 * The language dates are written in when a component receives no `locale`.
 */
export const defaultDateLocale = 'pt-BR'

/**
 * The IANA time zone an instant is shown in when a component receives no
 * `timeZone`. `undefined` is the zone of the person viewing; edit it in your
 * copy to pin every instant of the app to one zone.
 */
export const defaultDateTimeZone: string | undefined = undefined

/**
 * Names the zone an instant is shown in: the one given, else
 * {@link defaultDateTimeZone}, else the zone of the person viewing.
 *
 * @param timeZone - An IANA time zone, when the consumer passes one.
 * @returns An IANA time zone such as `America/Sao_Paulo`.
 */
export function resolveTimeZone(timeZone: string | undefined = defaultDateTimeZone): string {
  return timeZone ?? new Intl.DateTimeFormat().resolvedOptions().timeZone
}

/**
 * The named formats of the UI. A name says what is shown (`day` is day and
 * month, `date` adds the year, `month` is month and year, `weekday`, `time`)
 * and its suffix the length: none abbreviates the month, `Numeric` uses digits
 * only, `Long` spells the month and `Full` also spells the weekday.
 */
export const dateFormats = {
  date: { day: 'numeric', month: 'short', year: 'numeric' },
  dateFull: { day: 'numeric', month: 'long', weekday: 'long', year: 'numeric' },
  dateLong: { day: 'numeric', month: 'long', year: 'numeric' },
  dateNumeric: { day: '2-digit', month: '2-digit', year: 'numeric' },
  dateTimeLong: {
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    month: 'long',
    year: 'numeric',
  },
  dateTimeNumeric: {
    day: '2-digit',
    hour: 'numeric',
    minute: '2-digit',
    month: '2-digit',
    year: 'numeric',
  },
  day: { day: 'numeric', month: 'short' },
  dayFull: { day: 'numeric', month: 'long', weekday: 'long' },
  dayNumeric: { day: '2-digit', month: '2-digit' },
  dayTime: {
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    month: 'short',
  },
  month: { month: 'short', year: 'numeric' },
  monthLong: { month: 'long', year: 'numeric' },
  monthName: { month: 'short' },
  time: { hour: 'numeric', minute: '2-digit' },
  timeZoneOffset: { timeZoneName: 'shortOffset' },
  weekday: { weekday: 'short' },
  weekdayDay: { day: 'numeric', month: 'short', weekday: 'short' },
} satisfies Record<string, Intl.DateTimeFormatOptions>

export type DateFormat = keyof typeof dateFormats

export interface DateFormatOptions {
  hourCycle?: 'h11' | 'h12' | 'h23' | 'h24'
  locale?: string
  timeZone?: string
}

const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/
const MILLISECONDS_IN_DAY = 86_400_000
const MILLISECONDS_IN_MINUTE = 60_000

const dateFormatters = new Map<string, Intl.DateTimeFormat>()
const relativeFormatters = new Map<string, Intl.RelativeTimeFormat>()

/**
 * Type guard for a `Date` whose time is not `NaN`.
 *
 * @param value - Any value, typically the result of parsing user input.
 */
export function isValidDate(value: unknown): value is Date {
  return value instanceof Date && !Number.isNaN(value.getTime())
}

/**
 * Parses an ISO 8601 string, such as the value stored by a date property.
 *
 * @param value - The serialized date; empty values are treated as absent.
 * @returns The parsed date, or `null` when the value is absent or invalid.
 */
export function parseIsoDate(value: string | null | undefined): Date | null {
  if (!value) return null
  const date = new Date(value)
  return isValidDate(date) ? date : null
}

/**
 * Coerces a cell value into a `Date`. A date-only string (`2026-08-04`) is
 * read as local midnight, because `new Date('2026-08-04')` is UTC midnight and
 * would display as the previous day in any negative time zone.
 *
 * @param value - A `Date`, a date string or anything `String()` can serialize.
 * @returns A date that may be invalid; check it with {@link isValidDate}.
 */
export function parseDateValue(value: unknown): Date {
  if (value instanceof Date) return value
  const raw = String(value)
  return DATE_ONLY_PATTERN.test(raw) ? new Date(`${raw}T00:00:00`) : new Date(raw)
}

/**
 * Serializes the local calendar day of a date as noon UTC, so the day survives
 * a round trip through any time zone.
 *
 * @param date - A date whose local year, month and day are kept.
 * @returns An ISO string such as `2026-06-19T12:00:00.000Z`.
 */
export function serializeIsoDay(date: Date): string {
  return new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), 12)).toISOString()
}

/**
 * Reads a stored value as a day or an instant. A date-only string
 * (`2026-08-04`) is a day, so no time zone can move it to another date; any
 * other string or `Date` is an instant.
 *
 * @param value - A `Date`, a date string or anything `String()` can serialize.
 * @returns The day or instant, or `null` when the value is absent or invalid.
 */
export function parseDayOrInstant(value: unknown): CalendarDate | Date | null {
  if (value === null || value === undefined || value === '') return null
  if (value instanceof Date) return isValidDate(value) ? value : null
  const raw = String(value)
  if (DATE_ONLY_PATTERN.test(raw)) {
    const [year, month, day] = raw.split('-').map(Number) as [number, number, number]
    return { day, month, year }
  }
  const date = new Date(raw)
  return isValidDate(date) ? date : null
}

/**
 * Formats a day or an instant in one of the {@link dateFormats}. A
 * `CalendarDate` is a day and is written as is; a `Date` is an instant and is
 * shown in `timeZone`, or in {@link defaultDateTimeZone} when it is omitted.
 *
 * @param value - A calendar day or a valid instant.
 * @param format - The name of the format, such as `day` or `dateTimeLong`.
 * @param options - Locale (defaults to {@link defaultDateLocale}), IANA time
 * zone and hour cycle (defaults to the locale's).
 * @returns The formatted text, such as `Jun 19` or `19 de jun.`; for
 * `timeZoneOffset`, only the zone, such as `GMT-3`.
 */
export function formatDate(value: CalendarDate | Date, format: DateFormat, options: DateFormatOptions = {}): string {
  const { date, timeZone } = toFormattable(value, options.timeZone)
  const formatter = getDateFormatter(format, { ...options, timeZone })
  if (format !== 'timeZoneOffset') return formatter.format(date)
  return formatter.formatToParts(date).find((part) => part.type === 'timeZoneName')?.value ?? ''
}

/**
 * Formats the span between two days or two instants, joining the parts they
 * share: `Jun 19 – 24`, `19 – 24 de jun.`.
 *
 * @param from - The first day or instant.
 * @param to - The last day or instant, of the same kind as `from`.
 * @param format - The name of the format of each end.
 * @param options - See {@link formatDate}.
 */
export function formatDateRange(
  from: CalendarDate,
  to: CalendarDate,
  format: DateFormat,
  options?: DateFormatOptions,
): string
export function formatDateRange(from: Date, to: Date, format: DateFormat, options?: DateFormatOptions): string
export function formatDateRange(
  from: CalendarDate | Date,
  to: CalendarDate | Date,
  format: DateFormat,
  options: DateFormatOptions = {},
): string {
  const start = toFormattable(from, options.timeZone)
  const end = toFormattable(to, options.timeZone)
  return getDateFormatter(format, {
    ...options,
    timeZone: start.timeZone,
  }).formatRange(start.date, end.date)
}

/**
 * Counts the civil days between two instants as seen on the wall clock of a
 * time zone, so an instant just after midnight in that zone counts as the
 * next day even when it is still the previous day in UTC.
 *
 * @param from - The reference instant, usually now.
 * @param to - The instant being measured, such as a due date.
 * @param timeZone - An IANA time zone.
 * @returns Negative when `to` falls on an earlier day than `from`.
 */
export function dayOffsetInTimeZone(from: Date, to: Date, timeZone: string): number {
  return dayNumber(toZonedDateTime(to, timeZone).date) - dayNumber(toZonedDateTime(from, timeZone).date)
}

/**
 * Names a day relative to today (`Yesterday`, `Today`, `Tomorrow`, `In 3
 * days`) with the first letter upper-cased for the locale.
 *
 * @param dayOffset - Civil days from today; see {@link dayOffsetInTimeZone}.
 * @param locale - A BCP 47 locale tag; defaults to {@link defaultDateLocale}.
 */
export function formatRelativeDay(dayOffset: number, locale: string = defaultDateLocale): string {
  const label = getRelativeFormatter(locale).format(dayOffset, 'day')
  return label.charAt(0).toLocaleUpperCase(locale) + label.slice(1)
}

/**
 * Names how long ago or how far ahead an instant is, in the largest whole
 * unit up to days: `now`, `5 minutes ago`, `in 2 hours`, `3 days ago`.
 *
 * @param value - The instant being described.
 * @param now - The reference instant, usually the current time.
 * @param locale - A BCP 47 locale tag; defaults to {@link defaultDateLocale}.
 */
export function formatRelativeTime(value: Date, now: Date, locale: string = defaultDateLocale): string {
  const formatter = getRelativeFormatter(locale)
  const minutes = Math.round((value.getTime() - now.getTime()) / MILLISECONDS_IN_MINUTE)
  if (minutes === 0) return formatter.format(0, 'second')
  if (Math.abs(minutes) < 60) return formatter.format(minutes, 'minute')
  const hours = Math.round(minutes / 60)
  if (Math.abs(hours) < 24) return formatter.format(hours, 'hour')
  return formatter.format(Math.round(hours / 24), 'day')
}

/**
 * Moves a date by a number of local calendar days, keeping its time of day.
 *
 * @param date - The starting date; it is not mutated.
 * @param days - Days to add; negative values move backwards.
 */
export function addDays(date: Date, days: number): Date {
  const next = new Date(date)
  next.setDate(next.getDate() + days)
  return next
}

/**
 * Moves a date by a number of months. When the target month is shorter, the
 * day is clamped to its last day, so January 31 plus one month is the end of
 * February instead of early March.
 *
 * @param date - The starting date; it is not mutated.
 * @param months - Months to add; negative values move backwards.
 */
export function addMonths(date: Date, months: number): Date {
  const next = new Date(date)
  next.setDate(1)
  next.setMonth(next.getMonth() + months)
  const lastDay = new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate()
  next.setDate(Math.min(date.getDate(), lastDay))
  return next
}

/**
 * Moves a date by a number of years. February 29 becomes February 28 in a
 * common year.
 *
 * @param date - The starting date; it is not mutated.
 * @param years - Years to add; negative values move backwards.
 */
export function addYears(date: Date, years: number): Date {
  return addMonths(date, years * 12)
}

function toFormattable(
  value: CalendarDate | Date,
  timeZone: string | undefined = defaultDateTimeZone,
): { date: Date; timeZone: string | undefined } {
  if (value instanceof Date) return { date: value, timeZone }
  return {
    date: new Date(Date.UTC(value.year, value.month - 1, value.day)),
    timeZone: 'UTC',
  }
}

/** Building an `Intl` formatter costs ~50 formats, so one is kept per key. */
function getDateFormatter(
  format: DateFormat,
  { hourCycle, locale = defaultDateLocale, timeZone }: DateFormatOptions,
): Intl.DateTimeFormat {
  const key = `${format}|${locale}|${timeZone ?? ''}|${hourCycle ?? ''}`
  const cached = dateFormatters.get(key)
  if (cached) return cached

  const options: Intl.DateTimeFormatOptions = {
    ...dateFormats[format],
    ...(hourCycle ? { hourCycle } : {}),
    ...(timeZone ? { timeZone } : {}),
  }
  const numericHour = new Intl.DateTimeFormat(locale, options)
  const formatter = usesTwentyFourHourClock(numericHour)
    ? new Intl.DateTimeFormat(locale, { ...options, hour: '2-digit' })
    : numericHour
  dateFormatters.set(key, formatter)

  return formatter
}

/** A 24-hour clock pads the hour (`06:00`); a 12-hour one does not (`6:00 AM`). */
function usesTwentyFourHourClock(formatter: Intl.DateTimeFormat): boolean {
  const { hour, hourCycle } = formatter.resolvedOptions()
  return hour !== undefined && (hourCycle === 'h23' || hourCycle === 'h24')
}

function getRelativeFormatter(locale: string): Intl.RelativeTimeFormat {
  const cached = relativeFormatters.get(locale)
  if (cached) return cached

  const formatter = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' })
  relativeFormatters.set(locale, formatter)

  return formatter
}

/** Days since the Unix epoch for a calendar date, ignoring time zones. */
function dayNumber(date: CalendarDate): number {
  return Date.UTC(date.year, date.month - 1, date.day) / MILLISECONDS_IN_DAY
}
