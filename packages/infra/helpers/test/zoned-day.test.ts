import { describe, expect, test } from 'bun:test'
import { dayOf, zonedDay, zonedParts } from '../src/zoned-day'

const SP = 'America/Sao_Paulo'

describe('zonedDay', () => {
  test('23:30 in São Paulo is already the next day in UTC', () => {
    const instant = new Date('2026-03-10T02:30:00.000Z')
    expect(instant.toISOString().slice(0, 10)).toBe('2026-03-10')
    expect(zonedDay(instant, SP)).toBe('2026-03-09')
    expect(zonedParts(instant, SP)).toMatchObject({ day: 9, hour: 23, minute: 30 })
  })

  test('midnight in São Paulo is 03:00 UTC', () => {
    expect(zonedDay(new Date('2026-03-10T03:30:00.000Z'), SP)).toBe('2026-03-10')
    expect(zonedDay(new Date('2026-03-10T02:59:59.000Z'), SP)).toBe('2026-03-09')
  })

  test('reads another zone', () => {
    expect(zonedDay(new Date('2026-03-10T23:30:00.000Z'), 'Asia/Tokyo')).toBe('2026-03-11')
  })

  test('dayOf pads the parts', () => {
    expect(dayOf({ year: 2026, month: 3, day: 9 })).toBe('2026-03-09')
  })
})
