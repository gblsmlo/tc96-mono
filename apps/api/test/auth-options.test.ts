import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'bun:test'
import { createAuth } from '@tc96/auth-config'
import * as schema from '@tc96/database/schemas'
import { createTestDb } from '@tc96/database/testing'
import { sql } from 'drizzle-orm'
import { createApiApp } from '../src/app'
import { createEnv } from '@tc96/env'
import {
  allowedOriginsFrom,
  apiAuthEnv,
  type AuthEnv,
  authOptionsFrom,
  cookieDomainSchema,
  mobileAppSchemeSchema,
} from '../src/auth-options'

// The composition of Better Auth from the api's env, as src/index.ts does it, with a fixed env instead of the
// developer's .env.

const env: AuthEnv = {
  BETTER_AUTH_SECRET: 'test-secret-at-least-32-characters-long',
  BETTER_AUTH_URL: 'http://localhost:3001',
  WEB_URL: 'http://localhost:3000',
  ADMIN_URL: 'http://localhost:4000',
}

let db: Awaited<ReturnType<typeof createTestDb>>
beforeAll(async () => {
  db = await createTestDb()
})
beforeEach(async () => {
  await db.execute(sql`truncate table users restart identity cascade`)
})
afterAll(() => db.$client.close())

/** The session cookie the sign-up answers, as Set-Cookie, from an api composed with `authOptionsFrom(apiEnv)`. */
const sessionSetCookie = async (apiEnv: AuthEnv) => {
  const app = createApiApp({
    db,
    allowedOrigins: allowedOriginsFrom(apiEnv),
    auth: createAuth(db, { schema, ...authOptionsFrom(apiEnv) }),
    log: () => {},
  })
  const res = await app.handle(
    new Request('http://localhost/api/auth/sign-up/email', {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: env.WEB_URL },
      body: JSON.stringify({ name: 'Ada Lovelace', email: 'ada@example.com', password: 'correct horse battery' }),
    }),
  )
  expect(res.status).toBe(200)
  const cookie = res.headers.getSetCookie().find((value) => value.startsWith('better-auth.session_token='))
  if (!cookie) throw new Error('no session cookie')
  return cookie
}

describe('authOptionsFrom', () => {
  test('with AUTH_COOKIE_DOMAIN, the session cookie is set on that parent domain', async () => {
    expect(await sessionSetCookie({ ...env, AUTH_COOKIE_DOMAIN: 'example.com' })).toContain('Domain=example.com')
  })

  test('without it, the session cookie is host-only: no Domain attribute', async () => {
    expect((await sessionSetCookie(env)).toLowerCase()).not.toContain('domain=')
  })

  test('trusts the web and the admin, the same list the api answers with CORS', () => {
    expect(authOptionsFrom(env).trustedOrigins).toEqual([env.WEB_URL, env.ADMIN_URL])
    expect(authOptionsFrom(env).trustedOrigins).toEqual(allowedOriginsFrom(env))
  })

  test("reduces each URL to its origin: a browser's Origin never has a path or a trailing slash", () => {
    const urls = { WEB_URL: 'https://example.com/', ADMIN_URL: 'https://example.com:8443/admin' }
    expect(allowedOriginsFrom(urls)).toEqual(['https://example.com', 'https://example.com:8443'])
    expect(authOptionsFrom({ ...env, ...urls }).trustedOrigins).toEqual(allowedOriginsFrom(urls))
  })

  test('lists one origin once when the web and the admin share it', () => {
    expect(allowedOriginsFrom({ WEB_URL: 'https://example.com/', ADMIN_URL: 'https://example.com/admin' })).toEqual([
      'https://example.com',
    ])
  })
})

describe('AUTH_COOKIE_DOMAIN', () => {
  test('is a bare hostname, with an optional leading dot', () => {
    for (const domain of ['example.com', '.example.com', 'app.example.co.uk', 'localhost', 'my-app.example.com'])
      expect({ domain, ok: cookieDomainSchema.safeParse(domain).success }).toEqual({ domain, ok: true })
  })

  test('refuses a scheme, a port, a path or anything a Domain attribute cannot hold', () => {
    const invalid = [
      'https://example.com',
      'example.com:443',
      'example.com/admin',
      'example.com.',
      '-example.com',
      'exa mple.com',
      '',
      '..example.com',
    ]
    for (const domain of invalid)
      expect({ domain, ok: cookieDomainSchema.safeParse(domain).success }).toEqual({ domain, ok: false })
  })
})

// Better Auth skips its origin check under NODE_ENV=test, read once when it loads, so this runs a process of its own
// with NODE_ENV=development (test/origin-check-process.ts, on PGlite: no Postgres needed).
describe('the origin check, outside NODE_ENV=test', () => {
  const ADMIN = 'http://localhost:4000'
  const runProcess = async <T>(file: string, ...args: string[]) => {
    const child = Bun.spawn(['bun', `${import.meta.dir}/${file}`, ...args], {
      cwd: `${import.meta.dir}/..`,
      // LOG_LEVEL silent: whatever the developer's .env says, the child prints only its result line.
      env: { ...process.env, NODE_ENV: 'development', TEST: '', LOG_LEVEL: 'silent' },
      stdout: 'pipe',
      stderr: 'pipe',
    })
    const [code, stdout, stderr] = await Promise.all([
      child.exited,
      new Response(child.stdout).text(),
      new Response(child.stderr).text(),
    ])
    expect(code, stderr).toBe(0)
    // The result line, wherever it is: a log line of Better Auth may come before or after it.
    const result = stdout.split('\n').find((line) => line.startsWith('{"nodeEnv"'))
    if (!result) throw new Error(`no result line in the child's output:\n${stdout}\n${stderr}`)
    return JSON.parse(result) as T
  }
  const run = (...args: string[]) =>
    runProcess<{ nodeEnv: string; signUp: number; signOut: number }>('origin-check-process.ts', ...args)

  test(
    'a sign-out through the admin proxy (Origin: ADMIN_URL) answers 200, and 403 from an origin that is not ADMIN_URL',
    async () => {
      const [trusted, untrusted, withSlash] = await Promise.all([
        run(ADMIN, ADMIN),
        run(ADMIN, 'http://localhost:4001'),
        run(ADMIN, `${ADMIN}/`),
      ])
      expect(trusted).toEqual({ nodeEnv: 'development', signUp: 200, signOut: 200 })
      expect(untrusted).toEqual({ nodeEnv: 'development', signUp: 200, signOut: 403 })
      // ADMIN_URL with a trailing slash still matches the browser's Origin, which never has one.
      expect(withSlash.signOut).toBe(200)
    },
    { timeout: 60_000 },
  )

  test(
    'a sign-in that returns to the mobile app, and its sign-out, answer 200; another scheme, or none configured, 403',
    async () => {
      expect(await runProcess<unknown>('mobile-scheme-process.ts')).toEqual({
        nodeEnv: 'development',
        own: 200,
        other: 403,
        unset: 403,
        signOut: 200,
        signOutOther: 403,
        signOutUnset: 403,
      })
    },
    { timeout: 60_000 },
  )
})

describe('MOBILE_APP_SCHEME', () => {
  const withScheme: AuthEnv = { ...env, MOBILE_APP_SCHEME: 'tc96' }

  test('is trusted by Better Auth and never enters the origins a browser may call from', () => {
    expect(authOptionsFrom(withScheme).trustedOrigins).toEqual([env.WEB_URL, env.ADMIN_URL, 'tc96://'])
    expect(allowedOriginsFrom(withScheme)).toEqual([env.WEB_URL, env.ADMIN_URL])
  })

  test('is a bare scheme of the app: no "://", no upper case, and none a browser or the system uses', () => {
    for (const scheme of ['tc96', 'com.example.app', 'my-app'])
      expect({ scheme, ok: mobileAppSchemeSchema.safeParse(scheme).success }).toEqual({ scheme, ok: true })
    for (const scheme of ['tc96://', 'TC96', '1app', '', '*', 'https', 'http', 'javascript', 'data', 'exp'])
      expect({ scheme, ok: mobileAppSchemeSchema.safeParse(scheme).success }).toEqual({ scheme, ok: false })
  })
})

describe('WEB_URL and ADMIN_URL', () => {
  test('are http(s) URLs: any other scheme fails at boot (`foo:bar` has the origin "null")', () => {
    const valid = { WEB_URL: 'https://web.example.com', ADMIN_URL: 'http://localhost:4000' }
    expect(createEnv(apiAuthEnv, valid)).toEqual(valid)
    for (const key of ['WEB_URL', 'ADMIN_URL'] as const)
      for (const value of ['foo:bar', 'javascript:alert(1)', 'ftp://example.com'])
        expect(() => createEnv(apiAuthEnv, { ...valid, [key]: value })).toThrow(key)
  })

  test('are both required: without the admin, the api would refuse it or let another origin in its place', () => {
    for (const key of ['WEB_URL', 'ADMIN_URL'] as const) {
      const { [key]: _, ...rest } = { WEB_URL: 'https://web.example.com', ADMIN_URL: 'https://admin.example.com' }
      expect(() => createEnv(apiAuthEnv, rest)).toThrow(key)
    }
  })
})
