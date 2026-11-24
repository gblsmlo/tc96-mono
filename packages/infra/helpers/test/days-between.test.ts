import { describe, expect, test } from 'bun:test'
import { daysBetween } from '../src/days-between'

describe('daysBetween', () => {
  test('is zero on the same day', () => {
    expect(daysBetween('2026-11-15', '2026-11-15')).toBe(0)
  })

  test('is positive forwards and negative backwards', () => {
    expect(daysBetween('2026-11-15', '2026-11-16')).toBe(1)
    expect(daysBetween('2026-11-15', '2026-11-29')).toBe(14)
    expect(daysBetween('2026-11-15', '2026-11-14')).toBe(-1)
    expect(daysBetween('2026-11-15', '2026-11-05')).toBe(-10)
  })

  test('crosses a year and a leap day', () => {
    expect(daysBetween('2026-12-31', '2027-01-01')).toBe(1)
    expect(daysBetween('2028-02-28', '2028-03-01')).toBe(2)
    expect(daysBetween('2027-01-01', '2026-01-01')).toBe(-365)
  })
})
