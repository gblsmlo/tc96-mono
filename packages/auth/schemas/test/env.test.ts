import { describe, expect, test } from 'bun:test'
import { z } from 'zod'
import { authClientEnv } from '../src/env'

// The shape is spread by the client app into its own env validation; `z.object` stands for it here. Moved here from
// `@tc96/auth-config` with the shape (T49 of CORE-04); since #73 both keys take http(s) URLs only.
const clientEnv = z.object(authClientEnv)

const client = { PUBLIC_API_URL: 'http://localhost:3001', PUBLIC_ADMIN_URL: 'http://localhost:4000' }

// The keys that failed, so a refusal is checked against the key it names.
const failedKeys = (result: { success: boolean; error?: z.ZodError }) =>
  (result.error?.issues ?? []).map((issue) => issue.path.join('.'))

describe('authClientEnv', () => {
  test('accepts the api and admin URLs', () => {
    expect(clientEnv.parse(client)).toEqual(client)
  })

  test('refuses a PUBLIC_API_URL and a PUBLIC_ADMIN_URL that are not URLs, naming each key', () => {
    const result = clientEnv.safeParse({ PUBLIC_API_URL: '/api', PUBLIC_ADMIN_URL: '' })
    expect(result.success).toBe(false)
    expect(failedKeys(result)).toEqual(['PUBLIC_API_URL', 'PUBLIC_ADMIN_URL'])
  })

  test('refuses a URL of another scheme than http(s): its origin is "null", nothing to compare a redirect with', () => {
    for (const key of ['PUBLIC_API_URL', 'PUBLIC_ADMIN_URL'] as const)
      for (const value of ['foo:bar', 'javascript:alert(1)', 'ftp://example.com']) {
        const result = clientEnv.safeParse({ ...client, [key]: value })
        expect({ key, value, failed: failedKeys(result) }).toEqual({ key, value, failed: [key] })
      }
    expect(clientEnv.parse({ ...client, PUBLIC_ADMIN_URL: 'https://admin.example.com' }).PUBLIC_ADMIN_URL).toBe(
      'https://admin.example.com',
    )
  })

  test('exposes exactly the two keys the browser sees', () => {
    expect(Object.keys(authClientEnv).sort()).toEqual(['PUBLIC_ADMIN_URL', 'PUBLIC_API_URL'])
  })
})
