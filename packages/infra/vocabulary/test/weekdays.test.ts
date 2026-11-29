import { describe, expect, test } from 'bun:test'
import { WEEKDAY_LONG, WEEKDAY_SHORT } from '../src/weekdays'

describe('weekdays', () => {
  test('starts on Sunday, the index `getUTCDay` returns', () => {
    expect(WEEKDAY_SHORT[new Date('2026-11-15T12:00:00Z').getUTCDay()]).toBe('dom')
    expect(WEEKDAY_LONG[new Date('2026-11-16T12:00:00Z').getUTCDay()]).toBe('segunda-feira')
  })

  test('short is the first three letters of long', () => {
    expect(WEEKDAY_LONG.map((day) => day.slice(0, 3))).toEqual([...WEEKDAY_SHORT])
  })
})
