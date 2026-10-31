import { describe, expect, test } from 'bun:test'
import { createTagBody, recordTagsBody, tagResponse, updateTagBody } from '../src/contract'
import {
  createTagInput,
  MAX_TAGS_PER_RECORD,
  normalizeTagName,
  recordTagsInput,
  tagParams,
  updateTagInput,
} from '../src/contract/query'

describe('normalizeTagName (AC-40)', () => {
  test('C18: one value for "Urgent", " urgent " and "URGENT"', () => {
    const values = new Set(['Urgent', ' urgent ', 'URGENT'].map(normalizeTagName))
    expect([...values]).toEqual(['urgent'])
  })

  test('C18: inner whitespace collapses to one space', () => {
    expect(normalizeTagName('alta   prioridade')).toBe('alta prioridade')
    expect(normalizeTagName('alta\t\n prioridade')).toBe('alta prioridade')
  })

  test('accented letters fold by case, and composed and decomposed forms agree', () => {
    expect(normalizeTagName('AÇÃO')).toBe('ação')
    expect(normalizeTagName('é')).toBe(normalizeTagName('é'))
  })
})

describe.each([
  ['input', createTagInput, updateTagInput, recordTagsInput],
  ['body', createTagBody, updateTagBody, recordTagsBody],
] as const)('tag writes, %s', (_name, create, update, applied) => {
  test('create needs a name and a color; the name is trimmed and collapsed, its case kept', () => {
    expect(create.safeParse({ name: 'Urgent' }).success).toBe(false)
    expect(create.safeParse({ color: 'red' }).success).toBe(false)
    expect(create.parse({ name: '  Alta   Prioridade ', color: 'red' }).name).toBe('Alta Prioridade')
  })

  test('an empty name, a long name and an unknown color are refused', () => {
    expect(create.safeParse({ name: '   ', color: 'red' }).success).toBe(false)
    expect(create.safeParse({ name: 'x'.repeat(41), color: 'red' }).success).toBe(false)
    expect(create.safeParse({ name: 'x'.repeat(40), color: 'red' }).success).toBe(true)
    expect(create.safeParse({ name: 'Urgent', color: 'magenta' }).success).toBe(false)
  })

  test('the workspace, the normalized name and the archive marker are not the client to send', () => {
    for (const extra of [{ organizationId: 1 }, { normalizedName: 'x' }, { archivedAt: null }, { id: 1 }]) {
      expect(create.safeParse({ name: 'Urgent', color: 'red', ...extra }).success).toBe(false)
    }
  })

  test('update refuses {} and accepts one field', () => {
    expect(update.safeParse({}).success).toBe(false)
    expect(update.safeParse({ name: 'New' }).success).toBe(true)
    expect(update.safeParse({ color: 'blue' }).success).toBe(true)
    expect(update.safeParse({ color: 'magenta' }).success).toBe(false)
  })

  test('a record takes at most 20 distinct tags', () => {
    const ids = (n: number) => Array.from({ length: n }, (_, i) => i + 1)
    expect(MAX_TAGS_PER_RECORD).toBe(20)
    expect(applied.safeParse({ tagIds: [] }).success).toBe(true)
    expect(applied.safeParse({ tagIds: ids(20) }).success).toBe(true)
    expect(applied.safeParse({ tagIds: ids(21) }).success).toBe(false)
    expect(applied.safeParse({ tagIds: [1, 1] }).success).toBe(false)
    expect(applied.safeParse({ tagIds: [0] }).success).toBe(false)
    expect(applied.safeParse({ tagIds: [1], organizationId: 1 }).success).toBe(false)
  })
})

describe('tag params and response', () => {
  test('the id is coerced from the path and must be positive', () => {
    expect(tagParams.parse({ id: '7' }).id).toBe(7)
    expect(tagParams.safeParse({ id: '0' }).success).toBe(false)
    expect(tagParams.safeParse({ id: 'abc' }).success).toBe(false)
  })

  test('the response carries id, name and color only', () => {
    expect(Object.keys(tagResponse.shape).sort()).toEqual(['color', 'id', 'name'])
  })
})
