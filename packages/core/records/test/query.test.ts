import { describe, expect, test } from 'bun:test'
import { recordType } from '@tc96/database/schemas'
import { RECORD_TYPES, recordRef, recordTypeSchema } from '../src/contract/query'

describe('the table-free record contract', () => {
  test('the list of types is the database enum, in order', () => {
    expect([...RECORD_TYPES]).toEqual(recordType.enumValues)
    expect(recordTypeSchema.options).toEqual(recordType.enumValues)
  })

  test('recordRef takes a type and a positive integer id, and refuses the rest', () => {
    const [type] = RECORD_TYPES
    expect(recordRef.safeParse({ type, id: 7 }).success).toBe(true)
    for (const bad of [{ type, id: '7' }, { type, id: 0 }, { type, id: 1.5 }, { type: 'nothing', id: 7 }, { id: 7 }]) {
      expect(recordRef.safeParse(bad).success).toBe(false)
    }
  })
})
