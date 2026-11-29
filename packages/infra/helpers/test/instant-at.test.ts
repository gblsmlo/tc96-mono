import { describe, expect, test } from 'bun:test'
import { instantAt, startOfZonedDay } from '../src/instant-at'
import { zonedDay } from '../src/zoned-day'

const SP = 'America/Sao_Paulo'

describe('instantAt', () => {
  test('lands on the wall-clock time of the zone', () => {
    expect(instantAt('2026-03-10', SP).toISOString()).toBe('2026-03-10T15:00:00.000Z')
    expect(startOfZonedDay('2026-03-10', SP).toISOString()).toBe('2026-03-10T03:00:00.000Z')
    expect(zonedDay(instantAt('2026-03-10', SP, 23, 59), SP)).toBe('2026-03-10')
  })

  test('follows a zone with daylight saving time', () => {
    expect(instantAt('2026-07-01', 'America/New_York', 12).toISOString()).toBe('2026-07-01T16:00:00.000Z')
    expect(instantAt('2026-01-01', 'America/New_York', 12).toISOString()).toBe('2026-01-01T17:00:00.000Z')
  })
})
