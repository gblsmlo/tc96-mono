import { describe, expect, test } from 'bun:test'
import { keyBytes, toBuffer } from '../src/crypto-key'

describe('keyBytes', () => {
  test('decodes a 32-byte base64 key and refuses another length', () => {
    expect(keyBytes(Buffer.alloc(32, 1).toString('base64')).byteLength).toBe(32)
    expect(() => keyBytes(Buffer.alloc(16).toString('base64'))).toThrow('32-byte')
  })

  test('toBuffer copies only the view, not the whole backing buffer', () => {
    const backing = new Uint8Array([1, 2, 3, 4])
    expect([...new Uint8Array(toBuffer(backing.subarray(1, 3)))]).toEqual([2, 3])
  })
})
