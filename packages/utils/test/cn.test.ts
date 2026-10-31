import { describe, expect, test } from 'bun:test'
import { cn } from '../src'

describe('cn', () => {
  test('joins class names and drops falsy values', () => {
    expect(cn('a', false, undefined, null, 'b', { c: true, d: false })).toBe('a b c')
  })

  test('lets the last conflicting Tailwind class win', () => {
    expect(cn('px-2 text-sm', 'px-4')).toBe('text-sm px-4')
  })
})
