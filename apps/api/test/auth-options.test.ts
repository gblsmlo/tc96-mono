import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'bun:test'
import { createAuth } from '@tc96/auth-config'
import * as schema from '@tc96/database/schemas'
import { createTestDb } from '@tc96/database/testing'
import { sql } from 'drizzle-orm'
import { createApiApp } from '../src/app'
import { type AuthEnv, authOptionsFrom } from '../src/auth-options'

// The composition of Better Auth from the api's env, as src/index.ts does it, with a fixed env instead of the
// developer's .env.

const env: AuthEnv = {
  BETTER_AUTH_SECRET: 'test-secret-at-least-32-characters-long',
  BETTER_AUTH_URL: 'http://localhost:3001',
  WEB_URL: 'http://localhost:3000',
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
  const app = createApiApp({ db, auth: createAuth(db, { schema, ...authOptionsFrom(apiEnv) }) })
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

  test('trusts the web, and the admin when ADMIN_URL is set, since its proxy forwards the Origin', () => {
    expect(authOptionsFrom(env).trustedOrigins).toEqual([env.WEB_URL])
    expect(authOptionsFrom({ ...env, ADMIN_URL: 'http://localhost:4000' }).trustedOrigins).toEqual([
      env.WEB_URL,
      'http://localhost:4000',
    ])
  })
})
