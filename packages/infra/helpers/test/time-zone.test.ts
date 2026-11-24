import { describe, expect, test } from 'bun:test'
import { DEFAULT_TIME_ZONE, isTimeZone } from '../src/time-zone'

describe('isTimeZone', () => {
  test('refuses what the runtime does not know', () => {
    expect(isTimeZone(DEFAULT_TIME_ZONE)).toBe(true)
    expect(isTimeZone('Mars/Olympus')).toBe(false)
  })
})
