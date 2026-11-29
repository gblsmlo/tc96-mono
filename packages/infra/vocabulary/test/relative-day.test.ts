import { describe, expect, test } from 'bun:test'
import { RELATIVE_DAY } from '../src/relative-day'

describe('relative day', () => {
  test('fills the count and the date', () => {
    expect(RELATIVE_DAY.inDays(3)).toBe('em 3 dias')
    expect(RELATIVE_DAY.on('5 nov')).toBe('em 5 nov')
  })
})
