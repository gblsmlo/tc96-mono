import type { CalendarDate } from './calendar-date'
import { zonedParts } from './zoned-day'

// Brazil has no daylight saving time today, but the offset is read from the zone, so a zone that has one
// still lands on the right instant.
const offsetAt = (instant: Date, timeZone: string) => {
  const parts = zonedParts(instant, timeZone)
  const asUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second)
  return asUtc - Math.floor(instant.getTime() / 1000) * 1000
}

/** The instant at which the zone's clock reads `day` at `hour:minute`. */
export function instantAt(day: CalendarDate, timeZone: string, hour = 12, minute = 0): Date {
  const [year = 1970, month = 1, date = 1] = day.split('-').map(Number)
  const wall = Date.UTC(year, month - 1, date, hour, minute)
  let instant = wall - offsetAt(new Date(wall), timeZone)
  instant = wall - offsetAt(new Date(instant), timeZone)
  return new Date(instant)
}

/** The first instant of the calendar date in the zone. */
export const startOfZonedDay = (day: CalendarDate, timeZone: string) => instantAt(day, timeZone, 0, 0)
