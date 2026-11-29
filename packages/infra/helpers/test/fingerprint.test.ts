import { describe, expect, test } from 'bun:test'
import { createFingerprinter } from '../src/fingerprint'

const key = Buffer.alloc(32, 7).toString('base64')

describe('createFingerprinter', () => {
  test('is stable for one workspace and label, and differs across workspaces and labels', async () => {
    const person = createFingerprinter(key, 'person-document:v1')
    const company = createFingerprinter(key, 'company-document:v1')
    const fingerprint = await person('52998224725', 1)
    expect(fingerprint).toMatch(/^[0-9a-f]{64}$/)
    expect(await person('52998224725', 1)).toBe(fingerprint)
    expect(await person('52998224725', 2)).not.toBe(fingerprint)
    expect(await company('52998224725', 1)).not.toBe(fingerprint)
  })
})
