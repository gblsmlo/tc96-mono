import { describe, expect, test } from 'bun:test'
import { z } from 'zod'
import * as config from '../src'
import { authEnv } from '../src'

// The shape is spread by the consumer into its own `createEnv({ ...authEnv })`; `z.object` stands for it here.
const serverEnv = z.object(authEnv)

const server = {
  BETTER_AUTH_SECRET: 'a'.repeat(32),
  BETTER_AUTH_URL: 'http://localhost:3001',
  WEB_URL: 'http://localhost:4321',
}

// The keys that failed, so a refusal is checked against the key it names.
const failedKeys = (result: { success: boolean; error?: z.ZodError }) =>
  (result.error?.issues ?? []).map((issue) => issue.path.join('.'))

describe('authEnv', () => {
  test('accepts a secret of 32 characters and two URLs', () => {
    expect(serverEnv.parse(server)).toEqual(server)
  })

  test('refuses a secret shorter than 32 characters, naming BETTER_AUTH_SECRET', () => {
    const result = serverEnv.safeParse({ ...server, BETTER_AUTH_SECRET: 'a'.repeat(31) })
    expect(result.success).toBe(false)
    expect(failedKeys(result)).toEqual(['BETTER_AUTH_SECRET'])
  })

  test('refuses a BETTER_AUTH_URL and a WEB_URL that are not URLs, naming each key', () => {
    const result = serverEnv.safeParse({ ...server, BETTER_AUTH_URL: 'api.example.com', WEB_URL: 'not a url' })
    expect(result.success).toBe(false)
    expect(failedKeys(result)).toEqual(['BETTER_AUTH_URL', 'WEB_URL'])
  })

  test('refuses a missing key, naming it', () => {
    const { WEB_URL: _missing, ...rest } = server
    expect(failedKeys(serverEnv.safeParse(rest))).toEqual(['WEB_URL'])
  })

  test('exposes exactly the three keys of the api', () => {
    expect(Object.keys(authEnv).sort()).toEqual(['BETTER_AUTH_SECRET', 'BETTER_AUTH_URL', 'WEB_URL'])
  })
})

// T49 of CORE-04: the client env moved to the isomorphic `@tc96/auth-schemas/env` (its tests went with it), so a
// client app never depends on this server sdk to read it.
describe('authClientEnv', () => {
  test('is no longer exported by the server sdk', () => {
    expect('authClientEnv' in config).toBe(false)
  })
})
