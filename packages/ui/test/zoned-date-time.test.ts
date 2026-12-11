import { describe, expect, test } from 'bun:test'
import { fromZonedDateTime, getTimeZoneOffsetMs, toZonedDateTime } from '../src/helpers/zoned-date-time'

const SAO_PAULO = 'America/Sao_Paulo'
const NEW_YORK = 'America/New_York'

describe('toZonedDateTime', () => {
  test('reads the day and minutes on the zone wall clock', () => {
    expect(toZonedDateTime(new Date('2026-06-20T02:30:00Z'), SAO_PAULO)).toEqual({
      date: { day: 19, month: 6, year: 2026 },
      minutes: 23 * 60 + 30,
    })
  })
})

describe('fromZonedDateTime', () => {
  test('returns the instant the zone wall clock shows', () => {
    const instant = fromZonedDateTime({ date: { day: 19, month: 6, year: 2026 }, minutes: 600 }, SAO_PAULO)
    expect(instant.toISOString()).toBe('2026-06-19T13:00:00.000Z')
  })

  test('moves a time skipped by spring forward to after the transition', () => {
    const instant = fromZonedDateTime({ date: { day: 8, month: 3, year: 2026 }, minutes: 150 }, NEW_YORK)
    expect(instant.toISOString()).toBe('2026-03-08T07:30:00.000Z')
  })

  test('keeps the first of the two readings at fall back', () => {
    const instant = fromZonedDateTime({ date: { day: 1, month: 11, year: 2026 }, minutes: 90 }, NEW_YORK)
    expect(instant.toISOString()).toBe('2026-11-01T05:30:00.000Z')
  })

  test('rolls minutes past midnight into the next day', () => {
    const instant = fromZonedDateTime({ date: { day: 19, month: 6, year: 2026 }, minutes: 1440 }, SAO_PAULO)
    expect(instant.toISOString()).toBe('2026-06-20T03:00:00.000Z')
  })

  test('returns a plain Date', () => {
    const instant = fromZonedDateTime({ date: { day: 19, month: 6, year: 2026 }, minutes: 0 }, SAO_PAULO)
    expect(Object.getPrototypeOf(instant)).toBe(Date.prototype)
  })
})

describe('getTimeZoneOffsetMs', () => {
  test('is negative west of UTC and follows daylight saving time', () => {
    expect(getTimeZoneOffsetMs(new Date('2026-06-19T12:00:00.500Z'), SAO_PAULO)).toBe(-3 * 3_600_000)
    expect(getTimeZoneOffsetMs(new Date('2026-07-01T12:00:00Z'), NEW_YORK)).toBe(-4 * 3_600_000)
    expect(getTimeZoneOffsetMs(new Date('2026-01-01T12:00:00Z'), NEW_YORK)).toBe(-5 * 3_600_000)
  })
})
