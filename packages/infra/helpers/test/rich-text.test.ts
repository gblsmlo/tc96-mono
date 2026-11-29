import { describe, expect, test } from 'bun:test'
import { isBlankRichText, nestsWithin, normalizeRichText, richTextFromPlain } from '../src/rich-text'

const nested = (depth: number): unknown => {
  let node: unknown = { text: 'deep' }
  for (let level = 0; level < depth; level += 1) node = { type: 'p', children: [node] }
  return [node]
}

describe('normalizeRichText', () => {
  test('turns a document with no text into null and keeps one with text', () => {
    expect(normalizeRichText(richTextFromPlain('   '))).toBeNull()
    expect(normalizeRichText(null)).toBeNull()
    expect(normalizeRichText(richTextFromPlain('Hi'))).toEqual(richTextFromPlain('Hi'))
  })

  test('isBlankRichText walks nested blocks', () => {
    expect(isBlankRichText([{ type: 'ul', children: [{ type: 'li', children: [{ text: 'x' }] }] }])).toBe(false)
    expect(isBlankRichText([])).toBe(true)
  })
})

describe('nestsWithin', () => {
  test('accepts up to the depth and refuses past it', () => {
    expect(nestsWithin(nested(3), 3)).toBe(true)
    expect(nestsWithin(nested(4), 3)).toBe(false)
  })
})
