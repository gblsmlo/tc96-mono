import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, setSystemTime, test } from 'bun:test'
import { createAuth } from '@tc96/auth-config'
import * as schema from '@tc96/database/schemas'
import { sessions } from '@tc96/database/schemas'
import { createTestDb } from '@tc96/database/testing'
import { userResponse } from '@tc96/users'
import { eq, sql } from 'drizzle-orm'
import { authOptionsFrom } from '../src/auth-options'
import { createApiApp } from '../src/app'
import { createTestAuth, operator, signedInCookie, testAllowedOrigins } from './test-auth'

// The session a browser holds, through the api as it runs: the cookie of a sign-in, its 30 days and the renewal after
// 15, GET /me, and the sign-out. The clock is moved with `setSystemTime`, which Better Auth reads for every expiry.

const DAY = 24 * 60 * 60 * 1000
const MINUTE = 60 * 1000
const THIRTY_DAYS_IN_SECONDS = 2_592_000
const signedInAt = new Date('2026-01-01T12:00:00Z')
const webOrigin = 'http://localhost:3000'

let db: Awaited<ReturnType<typeof createTestDb>>
beforeAll(async () => {
  db = await createTestDb()
})
beforeEach(async () => {
  await db.execute(sql`truncate table users restart identity cascade`)
  setSystemTime(signedInAt)
})
afterEach(() => {
  setSystemTime()
})
afterAll(() => db.$client.close())

type App = ReturnType<typeof createApiApp>

const app = () => createApiApp({ db, allowedOrigins: testAllowedOrigins, auth: createTestAuth(db), log: () => {} })
const later = (elapsed: number) => setSystemTime(new Date(signedInAt.getTime() + elapsed))

const signIn = (api: App) =>
  api.handle(
    new Request('http://localhost/api/auth/sign-in/email', {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: webOrigin },
      body: JSON.stringify({ email: operator.email, password: operator.password }),
    }),
  )

const me = (api: App, cookie?: string) =>
  api.handle(new Request('http://localhost/me', { headers: cookie ? { cookie } : {} }))

const signOut = (api: App, cookie: string) =>
  api.handle(
    new Request('http://localhost/api/auth/sign-out', { method: 'POST', headers: { cookie, origin: webOrigin } }),
  )

// The `Set-Cookie` of the session token, split into its attributes: `{ name, value, httponly: true, max-age: '…' }`.
const sessionCookieOf = (res: Response) => {
  const raw = res.headers.getSetCookie().find((value) => /^(__Secure-)?better-auth\.session_token=/.test(value))
  if (!raw) return undefined
  const [pair = '', ...attributes] = raw.split(';').map((part) => part.trim())
  const [name = '', value = ''] = pair.split('=')
  const parsed: Record<string, string | true> = { name, value }
  for (const attribute of attributes) {
    const [key = '', attributeValue] = attribute.split('=')
    parsed[key.toLowerCase()] = attributeValue ?? true
  }
  return parsed
}

// Signs up (no session kept), then signs in: the answer of the sign-in, and the `cookie` header a browser sends back.
const signedIn = async (api: App) => {
  await signedInCookie(api)
  const res = await signIn(api)
  const cookie = sessionCookieOf(res)
  if (res.status !== 200 || !cookie) throw new Error(`setup: sign-in answered ${res.status}`)
  return {
    res,
    cookie: `${cookie.name}=${cookie.value}`,
    token: decodeURIComponent(String(cookie.value)).split('.')[0],
  }
}

const expiryOf = async (token = '') => {
  const [row] = await db.select().from(sessions).where(eq(sessions.token, token))
  return row?.expiresAt.getTime()
}

describe("a sign-in's session cookie", () => {
  test('is HttpOnly, SameSite=Lax, on every path, for 30 days, host-only and not Secure on http', async () => {
    const { res } = await signedIn(app())

    expect(sessionCookieOf(res)).toMatchObject({
      name: 'better-auth.session_token',
      httponly: true,
      samesite: 'Lax',
      path: '/',
      'max-age': String(THIRTY_DAYS_IN_SECONDS),
    })
    expect(sessionCookieOf(res)).not.toHaveProperty('domain')
    expect(sessionCookieOf(res)).not.toHaveProperty('secure')
  })

  test('on https is Secure, under the __Secure- prefix, on the configured parent domain', async () => {
    const auth = createAuth(db, {
      schema,
      ...authOptionsFrom({
        BETTER_AUTH_SECRET: 'test-secret-at-least-32-characters-long',
        BETTER_AUTH_URL: 'https://api.example.com',
        WEB_URL: 'https://app.example.com',
        ADMIN_URL: 'https://admin.example.com',
        AUTH_COOKIE_DOMAIN: 'example.com',
      }),
    })
    const { res } = await signedIn(createApiApp({ db, allowedOrigins: testAllowedOrigins, auth, log: () => {} }))

    expect(sessionCookieOf(res)).toMatchObject({
      name: '__Secure-better-auth.session_token',
      secure: true,
      domain: 'example.com',
      httponly: true,
      samesite: 'Lax',
      path: '/',
      'max-age': String(THIRTY_DAYS_IN_SECONDS),
    })
  })

  test('opens a session row that expires 30 days after the sign-in', async () => {
    const { token } = await signedIn(app())

    expect(await expiryOf(token)).toBe(signedInAt.getTime() + 30 * DAY)
  })
})

describe('the renewal after 15 days', () => {
  test('a read a minute short of 15 days keeps the expiry and answers no cookie', async () => {
    const api = app()
    const { cookie, token } = await signedIn(api)
    later(15 * DAY - MINUTE)

    const res = await me(api, cookie)
    expect(res.status).toBe(200)
    expect(sessionCookieOf(res)).toBeUndefined()
    expect(await expiryOf(token)).toBe(signedInAt.getTime() + 30 * DAY)
  })

  test('a read 15 days and a minute later sets a new 30-day expiry and answers its cookie, attributes kept', async () => {
    const api = app()
    const { cookie, token } = await signedIn(api)
    later(15 * DAY + MINUTE)

    const res = await me(api, cookie)
    expect(res.status).toBe(200)
    expect(sessionCookieOf(res)).toMatchObject({
      name: 'better-auth.session_token',
      httponly: true,
      samesite: 'Lax',
      path: '/',
      'max-age': String(THIRTY_DAYS_IN_SECONDS),
    })
    expect(await expiryOf(token)).toBe(signedInAt.getTime() + 15 * DAY + MINUTE + 30 * DAY)
  })

  test('a session kept in use never lapses: renewed at day 20, it still opens at day 45', async () => {
    const api = app()
    const { cookie } = await signedIn(api)
    later(20 * DAY)
    expect((await me(api, cookie)).status).toBe(200)

    later(45 * DAY)
    expect((await me(api, cookie)).status).toBe(200)
  })
})

describe('GET /me', () => {
  test('with a session, answers 200 with the id, name and email, and only the public fields', async () => {
    const api = app()
    const { cookie } = await signedIn(api)

    const res = await me(api, cookie)
    expect(res.status).toBe(200)
    const body = (await res.json()) as Record<string, unknown>
    expect(body).toMatchObject({ id: 1, name: operator.name, email: operator.email })
    expect(Object.keys(body).sort()).toEqual(Object.keys(userResponse.shape).sort())
  })

  test('without a cookie, answers 401 in Problem Details', async () => {
    const res = await me(app())

    expect(res.status).toBe(401)
    expect(res.headers.get('content-type')).toStartWith('application/problem+json')
  })

  test('with a forged token, answers 401', async () => {
    expect((await me(app(), 'better-auth.session_token=forged.value')).status).toBe(401)
  })

  test('with a session left unread for more than 30 days, answers 401 and clears the cookie', async () => {
    const api = app()
    const { cookie } = await signedIn(api)
    later(30 * DAY + MINUTE)

    const res = await me(api, cookie)
    expect(res.status).toBe(401)
    expect(sessionCookieOf(res)).toMatchObject({ value: '', 'max-age': '0' })
  })
})

describe('POST /api/auth/sign-out', () => {
  test('clears the session cookie', async () => {
    const api = app()
    const { cookie } = await signedIn(api)

    const res = await signOut(api, cookie)
    expect(res.status).toBe(200)
    expect(sessionCookieOf(res)).toMatchObject({ name: 'better-auth.session_token', value: '', 'max-age': '0' })
  })

  test('the old cookie then answers 401 on GET /me, and its session row is gone', async () => {
    const api = app()
    const { cookie, token } = await signedIn(api)
    expect((await me(api, cookie)).status).toBe(200)

    expect((await signOut(api, cookie)).status).toBe(200)
    expect((await me(api, cookie)).status).toBe(401)
    expect(await expiryOf(token)).toBeUndefined()
  })
})
