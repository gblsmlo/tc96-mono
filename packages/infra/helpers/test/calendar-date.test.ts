import { describe, expect, test } from 'bun:test'
import { addDays, nextDay, weekdayOf } from '../src/calendar-date'

describe('calendar date', () => {
  test('addDays moves across a month, a year and backwards', () => {
    expect(addDays('2026-01-31', 1)).toBe('2026-02-01')
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
  })

  test('nextDay crosses a month and a leap day', () => {
    expect(nextDay('2026-01-31')).toBe('2026-02-01')
    expect(nextDay('2028-02-28')).toBe('2028-02-29')
  })

  test('weekdayOf reads Sunday as 0 and Saturday as 6', () => {
    expect(weekdayOf('2026-11-15')).toBe(0)
    expect(weekdayOf('2026-11-21')).toBe(6)
  })
})
