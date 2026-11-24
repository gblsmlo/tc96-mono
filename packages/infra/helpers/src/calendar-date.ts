/** A calendar date as `YYYY-MM-DD`, with no time and no zone. */
export type CalendarDate = string

const DAY_MS = 86_400_000

const toTime = (date: CalendarDate) => Date.parse(`${date}T00:00:00Z`)
const fromTime = (time: number): CalendarDate => new Date(time).toISOString().slice(0, 10)

export const addDays = (date: CalendarDate, days: number) => fromTime(toTime(date) + days * DAY_MS)

/** The day after, for a half-open range `[start, end)` over whole days. */
export const nextDay = (date: CalendarDate) => addDays(date, 1)

/** 0 is Sunday, 6 is Saturday. */
export const weekdayOf = (date: CalendarDate) => new Date(toTime(date)).getUTCDay()
