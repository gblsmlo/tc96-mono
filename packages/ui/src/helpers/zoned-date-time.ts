import { TZDate, tzOffset } from '@date-fns/tz'
import type { CalendarDay } from './calendar-date'

/**
 * A wall-clock reading in some time zone: the calendar day and the minutes
 * elapsed since local midnight.
 */
export interface ZonedDateTime {
  date: CalendarDay
  minutes: number
}

const MILLISECONDS_IN_MINUTE = 60_000

/**
 * Projects a UTC instant onto the wall clock of a time zone.
 *
 * @param instant - The UTC instant to project.
 * @param timeZone - An IANA time zone.
 * @returns The calendar day and the minutes since local midnight.
 */
export function toZonedDateTime(instant: Date, timeZone: string): ZonedDateTime {
  const zoned = new TZDate(instant, timeZone)

  return {
    date: { day: zoned.getDate(), month: zoned.getMonth() + 1, year: zoned.getFullYear() },
    minutes: zoned.getHours() * 60 + zoned.getMinutes(),
  }
}

/**
 * Offset of a time zone from UTC at a given instant.
 *
 * @param instant - The UTC instant to measure at.
 * @param timeZone - An IANA time zone.
 * @returns The offset in milliseconds; positive east of UTC.
 */
export function getTimeZoneOffsetMs(instant: Date, timeZone: string): number {
  return tzOffset(timeZone, instant) * MILLISECONDS_IN_MINUTE
}

/**
 * Converts a wall-clock reading in a time zone back to a UTC instant. An
 * ambiguous time (fall back) resolves to the first reading, and a nonexistent
 * time (spring forward) to the instant after the transition.
 *
 * @param zoned - The calendar day and minutes since local midnight.
 * @param timeZone - An IANA time zone.
 * @returns The UTC instant that shows that wall time in the zone.
 */
export function fromZonedDateTime(zoned: ZonedDateTime, timeZone: string): Date {
  const { date, minutes } = zoned

  return new Date(new TZDate(date.year, date.month - 1, date.day, 0, minutes, timeZone).getTime())
}
