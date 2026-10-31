import { describe, expect, test } from 'bun:test'
import { instantSchema, isSqlState, richTextSchema } from '../src'

describe('isSqlState', () => {
  test('reads the SQLSTATE from `code`, `errno`, or the cause a driver error is wrapped in', () => {
    expect(isSqlState({ code: '23505' }, '23505')).toBe(true)
    expect(isSqlState({ errno: '23503' }, '23503')).toBe(true)
    expect(isSqlState(new Error('query failed', { cause: { code: '23514' } }), '23514')).toBe(true)
  })

  test('is false for another state, a plain error, or a value that is no error', () => {
    expect(isSqlState({ code: '23505' }, '23503')).toBe(false)
    expect(isSqlState(new Error('boom'), '23505')).toBe(false)
    for (const value of [undefined, null, 'x', 23505]) expect(isSqlState(value, '23505')).toBe(false)
  })
})

describe('richTextSchema', () => {
  test('accepts nested Plate nodes with marks, and refuses a node that is neither text nor element', () => {
    const doc = [
      {
        type: 'p',
        children: [
          { text: 'Hi', bold: true },
          { type: 'a', url: '/x', children: [{ text: 'x' }] },
        ],
      },
    ]
    expect(richTextSchema.safeParse(doc).success).toBe(true)
    expect(richTextSchema.safeParse([{ type: 'p' }]).success).toBe(false)
    expect(richTextSchema.safeParse('text').success).toBe(false)
  })
})

describe('instantSchema', () => {
  test('takes a Date or an ISO string with an offset, and yields a Date', () => {
    const date = new Date('2026-10-31T12:00:00Z')
    expect(instantSchema.parse(date)).toEqual(date)
    expect(instantSchema.parse('2026-10-31T12:00:00Z')).toEqual(date)
    expect(instantSchema.parse('2026-10-31T09:00:00-03:00')).toEqual(date)
    expect(instantSchema.safeParse('2026-10-31').success).toBe(false)
  })
})
