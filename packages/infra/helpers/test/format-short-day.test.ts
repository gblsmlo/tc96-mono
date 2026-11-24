import { describe, expect, test } from 'bun:test'
import { formatShortDay } from '../src/format-short-day'

const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

describe('formatShortDay', () => {
  test('drops the year of the current year and the leading zero of the day', () => {
    expect(formatShortDay('2026-11-05', '2026-11-15', MONTHS)).toBe('5 nov')
    expect(formatShortDay('2026-01-02', '2026-11-15', MONTHS)).toBe('2 jan')
  })

  test('keeps the year of another year, before or after', () => {
    expect(formatShortDay('2025-11-15', '2026-11-15', MONTHS)).toBe('15 nov 2025')
    expect(formatShortDay('2027-01-04', '2026-12-30', MONTHS)).toBe('4 jan 2027')
  })

  test('reads the month from the labels it is given', () => {
    expect(formatShortDay('2026-03-09', '2026-11-15', ['M1', 'M2', 'M3'])).toBe('9 M3')
  })
})
