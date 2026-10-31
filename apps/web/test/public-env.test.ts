import { describe, expect, test } from 'bun:test'
import { tmpdir } from 'node:os'
import { validatePublicEnv } from '../src/public-env-integration'
import { parsePublicEnv } from '../src/public-env'

const valid = { PUBLIC_API_URL: 'http://localhost:3000', PUBLIC_ADMIN_URL: 'https://admin.example.com' }

describe('parsePublicEnv', () => {
  test('accepts http and https origins', () => {
    expect(parsePublicEnv(valid)).toEqual(valid)
  })

  test('names every missing key', () => {
    expect(() => parsePublicEnv({})).toThrow(/PUBLIC_API_URL, PUBLIC_ADMIN_URL/)
  })

  test.each(['javascript:alert(1)', 'ftp://example.com', 'not a url', '', 'http://*.example.com'])(
    'rejects %p',
    (bad) => {
      expect(() => parsePublicEnv({ ...valid, PUBLIC_ADMIN_URL: bad })).toThrow(/PUBLIC_ADMIN_URL/)
    },
  )
})

describe('validatePublicEnv integration', () => {
  const setup = (command: 'build' | 'dev', root: string) =>
    (validatePublicEnv(root).hooks['astro:config:setup'] as (options: { command: string }) => void)({ command })

  const withEnv = (values: Record<string, string | undefined>, run: () => void) => {
    const saved = { api: process.env.PUBLIC_API_URL, admin: process.env.PUBLIC_ADMIN_URL }
    for (const key of ['PUBLIC_API_URL', 'PUBLIC_ADMIN_URL']) {
      const value = values[key]
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
    try {
      run()
    } finally {
      for (const [key, value] of [
        ['PUBLIC_API_URL', saved.api],
        ['PUBLIC_ADMIN_URL', saved.admin],
      ] as const) {
        if (value === undefined) delete process.env[key]
        else process.env[key] = value
      }
    }
  }

  // A root with no .env files: only the shell supplies the variables.
  const empty = tmpdir()

  test('fails the build when a variable is missing', () => {
    withEnv({}, () => expect(() => setup('build', empty)).toThrow(/PUBLIC_API_URL/))
  })

  test('fails the build when a variable is not an http(s) origin', () => {
    withEnv({ ...valid, PUBLIC_API_URL: 'javascript:alert(1)' }, () =>
      expect(() => setup('build', empty)).toThrow(/PUBLIC_API_URL/),
    )
  })

  test('passes the build with both set', () => {
    withEnv(valid, () => expect(() => setup('build', empty)).not.toThrow())
  })

  test('leaves dev and sync alone', () => {
    withEnv({}, () => expect(() => setup('dev', empty)).not.toThrow())
  })
})
