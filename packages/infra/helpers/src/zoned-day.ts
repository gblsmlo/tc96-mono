import type { CalendarDate } from './calendar-date'

export type ZonedParts = { year: number; month: number; day: number; hour: number; minute: number; second: number }

const formats = new Map<string, Intl.DateTimeFormat>()

const formatFor = (timeZone: string) => {
  let format = formats.get(timeZone)
  if (!format) {
    format = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
    formats.set(timeZone, format)
  }
  return format
}

/** The wall-clock reading of the instant in the zone. */
export function zonedParts(instant: Date, timeZone: string): ZonedParts {
  const read = Object.fromEntries(
    formatFor(timeZone)
      .formatToParts(instant)
      .map(({ type, value }) => [type, value]),
  )
  return {
    year: Number(read.year),
    month: Number(read.month),
    day: Number(read.day),
    hour: Number(read.hour),
    minute: Number(read.minute),
    second: Number(read.second),
  }
}

const pad = (value: number) => String(value).padStart(2, '0')

export const dayOf = ({ year, month, day }: Pick<ZonedParts, 'year' | 'month' | 'day'>): CalendarDate =>
  `${String(year).padStart(4, '0')}-${pad(month)}-${pad(day)}`

/** The calendar date the instant falls on in the zone: 23:30 in São Paulo is already the next day in UTC. */
export const zonedDay = (instant: Date, timeZone: string) => dayOf(zonedParts(instant, timeZone))
