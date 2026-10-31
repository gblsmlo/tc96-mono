import { describe, expect, test } from 'bun:test'
import { recordType } from '@tc96/database/schemas'
import { recordRef, recordRefParams, recordTypeSchema } from '../src'

describe('the record contract', () => {
  test('the types are the database enum, whatever it lists', () => {
    expect(recordTypeSchema.options).toEqual(recordType.enumValues)
  })

  test('recordRefParams takes a type and an id from a path, and refuses an unknown type or a bad id', () => {
    const [type] = recordType.enumValues
    expect(recordRefParams.parse({ type, id: '7' })).toEqual({ type, id: 7 })
    expect(recordRefParams.safeParse({ type: 'nothing', id: '7' }).success).toBe(false)
    for (const id of ['0', 'abc', '1.5']) expect(recordRefParams.safeParse({ type, id }).success).toBe(false)
  })

  test('recordRef wants a number', () => {
    const [type] = recordType.enumValues
    expect(recordRef.safeParse({ type, id: 7 }).success).toBe(true)
    expect(recordRef.safeParse({ type, id: '7' }).success).toBe(false)
  })
})
