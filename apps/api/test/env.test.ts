import { describe, expect, test } from 'bun:test'
import { parseEnv } from '../src/env'

// Passed as a source, so no test reads a developer's .env.
const valid = {
  DATABASE_URL: 'postgres://postgres:postgres@localhost:5432/tc96',
  BETTER_AUTH_SECRET: 'test-secret-at-least-32-characters-long',
  BETTER_AUTH_URL: 'http://localhost:3000',
  WEB_URL: 'http://localhost:5000',
  ADMIN_URL: 'http://localhost:4000',
}

describe('api env', () => {
  test('parses an empty AUTH_COOKIE_DOMAIN as absent, and a hostname as is', () => {
    expect(parseEnv({ ...valid, AUTH_COOKIE_DOMAIN: '' }).AUTH_COOKIE_DOMAIN).toBeUndefined()
    expect(parseEnv(valid).AUTH_COOKIE_DOMAIN).toBeUndefined()
    expect(parseEnv({ ...valid, AUTH_COOKIE_DOMAIN: 'example.com' }).AUTH_COOKIE_DOMAIN).toBe('example.com')
  })

  test('refuses a cookie domain that is not a host', () => {
    expect(() => parseEnv({ ...valid, AUTH_COOKIE_DOMAIN: 'not a host' })).toThrow('AUTH_COOKIE_DOMAIN')
  })

  test('refuses a missing WEB_URL or ADMIN_URL', () => {
    expect(() => parseEnv({ ...valid, WEB_URL: undefined })).toThrow('WEB_URL')
    expect(() => parseEnv({ ...valid, ADMIN_URL: undefined })).toThrow('ADMIN_URL')
  })

  test('refuses BETTER_AUTH_TRUSTED_ORIGINS, even empty', () => {
    expect(() => parseEnv({ ...valid, BETTER_AUTH_TRUSTED_ORIGINS: 'http://evil.test' })).toThrow(
      'BETTER_AUTH_TRUSTED_ORIGINS',
    )
    expect(() => parseEnv({ ...valid, BETTER_AUTH_TRUSTED_ORIGINS: '' })).toThrow('BETTER_AUTH_TRUSTED_ORIGINS')
  })

  test('trims every CLOUDFLARE_* value and reads an empty one as absent', () => {
    const env = parseEnv({
      ...valid,
      CLOUDFLARE_ACCOUNT_ID: ' acct\n',
      CLOUDFLARE_R2_ACCESS_KEY_ID: '  key ',
      CLOUDFLARE_R2_SECRET_ACCESS_KEY: 'secret ',
      CLOUDFLARE_R2_BUCKET: '',
    })
    expect(env).toMatchObject({
      CLOUDFLARE_ACCOUNT_ID: 'acct',
      CLOUDFLARE_R2_ACCESS_KEY_ID: 'key',
      CLOUDFLARE_R2_SECRET_ACCESS_KEY: 'secret',
    })
    expect(env.CLOUDFLARE_R2_BUCKET).toBeUndefined()
  })
})
