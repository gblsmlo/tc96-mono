import { describe, expect, test } from 'bun:test'
import { diffChanges } from '../src'

type Row = { title: string; dueAt: Date | null; tags: number[]; body: { text: string }[]; status: string }
const before: Row = { title: 'A', dueAt: null, tags: [1, 2], body: [{ text: 'x' }], status: 'pending' }
const fields = ['title', 'dueAt', 'tags', 'body', 'status'] as const

describe('diffChanges', () => {
  test('C36: only the changed fields come back', () => {
    expect(diffChanges(before, { ...before, title: 'B' }, fields)).toEqual([{ field: 'title', from: 'A', to: 'B' }])
  })

  test('equal objects, even when rebuilt, give no change', () => {
    const copy: Row = { ...before, tags: [1, 2], body: [{ text: 'x' }] }
    expect(diffChanges(before, copy, fields)).toEqual([])
    const withDate = { ...before, dueAt: new Date(5) }
    expect(diffChanges(withDate, { ...withDate, dueAt: new Date(5) }, fields)).toEqual([])
  })

  test('null to a value, and an array change, carry from and to', () => {
    const due = new Date('2026-11-01T10:00:00.000Z')
    const after = { ...before, dueAt: due, tags: [1, 2, 3] }
    expect(diffChanges(before, after, fields)).toEqual([
      { field: 'dueAt', from: null, to: due },
      { field: 'tags', from: [1, 2], to: [1, 2, 3] },
    ])
  })

  test('a field outside the list is ignored', () => {
    expect(diffChanges(before, { ...before, status: 'completed' }, ['title'])).toEqual([])
  })
})
