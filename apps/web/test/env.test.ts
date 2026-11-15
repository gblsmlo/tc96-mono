import { describe, expect, test } from 'bun:test'
import { env, parseClientEnv } from '../src/env'

const valid = { PUBLIC_API_URL: 'http://localhost:3001', PUBLIC_ADMIN_URL: 'http://localhost:4000' }
const keys = ['PUBLIC_API_URL', 'PUBLIC_ADMIN_URL'] as const
const otherKey = (key: (typeof keys)[number]) => keys.find((other) => other !== key) as string

/** The message `parseClientEnv` throws for `source`, or `undefined` when it does not throw. */
const messageOf = (source: Record<string, string | undefined>) => {
  try {
    parseClientEnv(source)
    return undefined
  } catch (error) {
    return (error as Error).message
  }
}

describe('parseClientEnv', () => {
  test('takes the api and admin URLs', () => {
    expect(parseClientEnv(valid)).toEqual(valid)
    expect(
      parseClientEnv({ PUBLIC_API_URL: 'https://api.example.com', PUBLIC_ADMIN_URL: 'https://admin.example.com' }),
    ).toEqual({ PUBLIC_API_URL: 'https://api.example.com', PUBLIC_ADMIN_URL: 'https://admin.example.com' })
  })

  test.each(keys)('a missing %s throws, and the error names that variable only', (key) => {
    const message = messageOf({ ...valid, [key]: undefined })
    expect(message).toContain(key)
    expect(message).not.toContain(otherKey(key))
  })

  test.each(keys)('a malformed %s throws, and the error names that variable only', (key) => {
    for (const value of ['', 'localhost:4000', '/api', 'foo:bar', 'javascript:alert(1)', 'ftp://example.com']) {
      const message = messageOf({ ...valid, [key]: value })
      expect({ value, named: message?.includes(key) }).toEqual({ value, named: true })
      expect({ value, other: message?.includes(otherKey(key)) }).toEqual({ value, other: false })
    }
  })

  test('both missing: the error names both variables', () => {
    const message = messageOf({})
    for (const key of keys) expect(message).toContain(key)
  })
})

describe('env', () => {
  // The values come from .env.test unless the shell exports its own (the shell wins), so only their shape is asserted.
  test('is the env of the run, parsed once: both variables, each an http(s) URL', () => {
    expect(Object.keys(env).sort()).toEqual([...keys].sort())
    expect(parseClientEnv(env)).toEqual(env)
    for (const key of keys) expect(new URL(env[key]).protocol).toMatch(/^https?:$/)
  })
})
