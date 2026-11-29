import { describe, expect, test } from 'bun:test'
import { asDay } from '../src/as-day'

describe('asDay', () => {
  test('turns the Date Eden parsed back into the calendar day', () => {
    expect(asDay(new Date('2026-11-15T00:00:00.000Z'))).toBe('2026-11-15')
  })

  test('keeps a day that is already text', () => {
    expect(asDay('2026-11-15')).toBe('2026-11-15')
  })
})
