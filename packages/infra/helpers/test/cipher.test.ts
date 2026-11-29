import { describe, expect, test } from 'bun:test'
import { createSensitiveDataCipher } from '../src/cipher'

const key = Buffer.alloc(32, 7).toString('base64')
const otherKey = Buffer.alloc(32, 8).toString('base64')
const context = { scope: 'person-document', field: 'document', organizationId: 1 }

describe('createSensitiveDataCipher', () => {
  test('round-trips a value and never writes it in clear', async () => {
    const cipher = createSensitiveDataCipher(key)
    const stored = await cipher.encrypt('52998224725', context)
    expect(stored).toStartWith('v1:')
    expect(stored).not.toContain('52998224725')
    expect(await cipher.decrypt(stored, context)).toBe('52998224725')
  })

  test('opens only with the same key, workspace, scope and field', async () => {
    const cipher = createSensitiveDataCipher(key)
    const stored = await cipher.encrypt('52998224725', context)
    const refused = [
      () => createSensitiveDataCipher(otherKey).decrypt(stored, context),
      () => cipher.decrypt(stored, { ...context, organizationId: 2 }),
      () => cipher.decrypt(stored, { ...context, scope: 'company-document' }),
      () => cipher.decrypt(stored, { ...context, field: 'other' }),
    ]
    for (const attempt of refused) {
      const outcome = await attempt().then(
        () => 'opened',
        (error: Error) => error.message,
      )
      expect(outcome).toBe('Unable to decrypt sensitive data.')
    }
  })

  test('refuses a key that is not 32 bytes', () => {
    expect(() => createSensitiveDataCipher(Buffer.alloc(16).toString('base64'))).toThrow('32-byte')
  })
})
