import { describe, expect, test } from 'bun:test'
import { createRecordLinkBody, recordLinkResponse } from '../src/contract'
import { createRecordLinkInput, recordLinkParams } from '../src/contract/query'

describe.each([
  ['input', createRecordLinkInput],
  ['body', createRecordLinkBody],
] as const)('record link write, %s', (_name, create) => {
  const from = { type: 'task', id: 1 }
  const to = { type: 'agenda_entry', id: 2 }

  test('two different records are accepted', () => {
    expect(create.safeParse({ from, to }).success).toBe(true)
  })

  test('a record is never linked to itself', () => {
    expect(create.safeParse({ from, to: from }).success).toBe(false)
  })

  test('an end needs a known type and a positive id', () => {
    expect(create.safeParse({ from, to: { type: 'nothing', id: 2 } }).success).toBe(false)
    expect(create.safeParse({ from, to: { type: 'task', id: 0 } }).success).toBe(false)
    expect(create.safeParse({ from }).success).toBe(false)
  })

  test('the workspace is not the client to send', () => {
    expect(create.safeParse({ from, to, organizationId: 1 }).success).toBe(false)
  })
})

describe('record link params and response', () => {
  test('the id is coerced from the path and must be positive', () => {
    expect(recordLinkParams.parse({ id: '9' }).id).toBe(9)
    expect(recordLinkParams.safeParse({ id: '0' }).success).toBe(false)
  })

  test('the response shows the other end with its title, and not the workspace', () => {
    const row = { id: 1, other: { type: 'note' as const, id: 3, title: 'Minutes' } }
    expect(recordLinkResponse.parse({ ...row, organizationId: 1 })).toEqual(row)
    expect(recordLinkResponse.safeParse({ id: 1, other: { type: 'note', id: 3 } }).success).toBe(false)
  })
})
