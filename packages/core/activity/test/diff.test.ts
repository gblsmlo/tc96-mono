import { describe, expect, test } from 'bun:test'
import { type ActivityFieldCatalog, diffFields } from '../src'

type Row = { title: string; status: string; dueAt: Date | null; body: unknown; priority: string | null }

const catalog: ActivityFieldCatalog<Row> = {
  title: 'name',
  status: 'value',
  priority: 'value',
  dueAt: 'name',
  body: 'name',
}
const before: Row = {
  title: 'Call',
  status: 'pending',
  dueAt: new Date('2026-10-01'),
  body: [{ text: 'a' }],
  priority: null,
}

describe('diffFields', () => {
  test('lists nothing when no catalog field changed', () => {
    expect(diffFields(before, { ...before, dueAt: new Date('2026-10-01'), body: [{ text: 'a' }] }, catalog)).toEqual([])
  })

  test('keeps the values of a `value` field, null included', () => {
    expect(diffFields(before, { ...before, status: 'completed', priority: 'high' }, catalog)).toEqual([
      { field: 'status', from: 'pending', to: 'completed' },
      { field: 'priority', from: null, to: 'high' },
    ])
  })

  test('records a `name` field without its values: text, dates and rich text', () => {
    expect(diffFields(before, { ...before, title: 'Email', dueAt: null, body: [{ text: 'b' }] }, catalog)).toEqual([
      { field: 'title' },
      { field: 'dueAt' },
      { field: 'body' },
    ])
  })

  test('ignores a field outside the catalog', () => {
    const narrow: ActivityFieldCatalog<Row> = { status: 'value' }
    expect(diffFields(before, { ...before, title: 'Email' }, narrow)).toEqual([])
  })
})
