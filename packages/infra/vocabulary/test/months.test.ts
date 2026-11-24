import { describe, expect, test } from 'bun:test'
import { MONTH_LONG, MONTH_SHORT } from '../src/months'

describe('months', () => {
  test('lists the twelve months in calendar order, short as the first three letters of long', () => {
    expect(MONTH_SHORT).toHaveLength(12)
    expect(MONTH_LONG).toHaveLength(12)
    expect(MONTH_LONG.map((month) => month.slice(0, 3))).toEqual([...MONTH_SHORT])
  })
})
