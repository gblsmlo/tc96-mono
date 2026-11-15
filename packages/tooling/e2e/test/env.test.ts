import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { readE2eEnv } from '../src/env'

const WORKSPACE = join(import.meta.dirname, '..')

/** The `KEY=value` lines of an env file, comments and blank lines skipped. */
const parseEnvFile = (path: string) =>
  Object.fromEntries(
    readFileSync(path, 'utf8')
      .split('\n')
      .filter((line) => line.trim() !== '' && !line.startsWith('#'))
      .map((line) => [line.slice(0, line.indexOf('=')), line.slice(line.indexOf('=') + 1)]),
  )

const example = parseEnvFile(join(WORKSPACE, '.env.example'))
// The dev database's URL, as the database package commits it: the e2e runner must never accept it.
const devDatabaseUrl = parseEnvFile(join(WORKSPACE, '..', '..', 'infra', 'database', '.env.example')).DATABASE_URL

describe('readE2eEnv', () => {
  test('accepts the committed .env.example, with the apps on 3200, 3201 and 3202', () => {
    const env = readE2eEnv(example)
    expect(env.webUrl).toBe('http://localhost:3200')
    expect(env.apiUrl).toBe('http://localhost:3201')
    expect(env.adminUrl).toBe('http://localhost:3202')
    expect(env.isCI).toBe(false)
  })

  test('defaults the ports when the env leaves them out', () => {
    const { E2E_DATABASE_URL, E2E_OWNER_URL, E2E_BETTER_AUTH_SECRET } = example
    const env = readE2eEnv({ E2E_DATABASE_URL, E2E_OWNER_URL, E2E_BETTER_AUTH_SECRET, CI: 'true' })
    expect([env.E2E_WEB_PORT, env.E2E_API_PORT, env.E2E_ADMIN_PORT]).toEqual([3200, 3201, 3202])
    expect(env.isCI).toBe(true)
    expect(env.databaseName).toBe('tc96_e2e')
  })

  test.each([
    ['true', true],
    ['1', true],
    ['false', false],
    ['FALSE', false],
    ['0', false],
    ['', false],
  ])('reads CI=%p as %p', (value, isCI) => {
    expect(readE2eEnv({ ...example, CI: value }).isCI).toBe(isCI)
  })

  test('refuses the dev DATABASE_URL of packages/infra/database/.env.example, as either URL', () => {
    expect(devDatabaseUrl).toEndWith('/tc96')
    expect(() => readE2eEnv({ ...example, E2E_OWNER_URL: devDatabaseUrl })).toThrow('E2E_OWNER_URL')
    expect(() => readE2eEnv({ ...example, E2E_DATABASE_URL: devDatabaseUrl })).toThrow('E2E_DATABASE_URL')
  })

  test.each(['tc96', 'tc96_dev', 'tc96e2e', 'tc96_e2ex', 'postgres', 'tc96_E2E', 'tc96_e2e"; drop'])(
    'refuses the database %p',
    (name) => {
      const url = `postgres://postgres:postgres@localhost:5432/${encodeURIComponent(name)}`
      expect(() => readE2eEnv({ ...example, E2E_OWNER_URL: url, E2E_DATABASE_URL: url })).toThrow('Invalid environment')
    },
  )

  test.each(['tc96_e2e', 'e2e', 'tc96_e2e_local', 'acme_e2e'])('accepts the database %p', (name) => {
    const env = readE2eEnv({
      ...example,
      E2E_OWNER_URL: `postgres://postgres:postgres@localhost:5432/${name}`,
      E2E_DATABASE_URL: `postgres://tc96_api:tc96_api@localhost:5432/${name}`,
    })
    expect(env.E2E_OWNER_URL).toEndWith(`/${name}`)
  })

  // The drivers take the database from the query too: postgres.js sends an unknown parameter in the startup message,
  // Bun SQL reads `dbname` and appends `database` after its own key. An e2e path must not hide the dev database.
  describe.each(['E2E_OWNER_URL', 'E2E_DATABASE_URL'] as const)('%s', (key) => {
    test.each(['?database=tc96', '?dbname=tc96', '?sslmode=disable&database=tc96', '?options=-c%20search_path%3Dx'])(
      'refuses the query %p',
      (query) => {
        expect(() => readE2eEnv({ ...example, [key]: `${example[key]}${query}` })).toThrow(key)
      },
    )

    test('refuses a fragment', () => {
      expect(() => readE2eEnv({ ...example, [key]: `${example[key]}#tc96` })).toThrow(key)
    })
  })

  test('accepts `sslmode`, the one query parameter that names no database', () => {
    const env = readE2eEnv({
      ...example,
      E2E_OWNER_URL: `${example.E2E_OWNER_URL}?sslmode=require`,
      E2E_DATABASE_URL: `${example.E2E_DATABASE_URL}?sslmode=require`,
    })
    expect(env.databaseName).toBe('tc96_e2e')
  })

  test.each([
    ['another host', 'postgres://tc96_api:tc96_api@db.example.com:5432/tc96_e2e'],
    ['another port', 'postgres://tc96_api:tc96_api@localhost:5433/tc96_e2e'],
  ])('refuses two URLs on %s', (_, url) => {
    expect(() => readE2eEnv({ ...example, E2E_DATABASE_URL: url })).toThrow('must name the same host and port')
  })

  test('reads a URL without a port as 5432', () => {
    const url = 'postgres://tc96_api:tc96_api@localhost/tc96_e2e'
    expect(readE2eEnv({ ...example, E2E_DATABASE_URL: url }).E2E_DATABASE_URL).toBe(url)
  })

  test('refuses two URLs that name different databases', () => {
    expect(() =>
      readE2eEnv({ ...example, E2E_DATABASE_URL: 'postgres://tc96_api:tc96_api@localhost:5432/other_e2e' }),
    ).toThrow('must name the same database')
  })

  test('refuses a Better Auth secret shorter than 32 characters', () => {
    expect(() => readE2eEnv({ ...example, E2E_BETTER_AUTH_SECRET: 'short' })).toThrow('E2E_BETTER_AUTH_SECRET')
  })
})
