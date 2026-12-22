import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, setSystemTime, test } from 'bun:test'
import { createTestDb } from '@tc96/database/testing'
import { sql } from 'drizzle-orm'
import { createApiApp } from '../src/app'
import { createMailedTestAuth, testAllowedOrigins } from './test-auth'

// The password reset a browser goes through on the api, with the email senders on: a request that tells nothing about
// the account, a link of 30 minutes of which only the newest works, a reset that ends every session and opens none,
// and the refusals of a bad link or a bad password. The clock is moved with `setSystemTime`, which Better Auth reads
// for every expiry.

const webOrigin = 'http://localhost:3000'
const MINUTE = 60 * 1000
const SECOND = 1000
const requestedAt = new Date('2026-12-16T12:00:00Z')
const at = (elapsed: number) => setSystemTime(new Date(requestedAt.getTime() + elapsed))

let db: Awaited<ReturnType<typeof createTestDb>>
beforeAll(async () => {
  db = await createTestDb()
})
afterAll(() => db.$client.close())

let mailed: ReturnType<typeof createMailedTestAuth>
let api: ReturnType<typeof createApiApp>
beforeEach(async () => {
  await db.execute(sql`truncate table users restart identity cascade`)
  at(0)
  mailed = createMailedTestAuth(db)
  api = createApiApp({ db, allowedOrigins: testAllowedOrigins, auth: mailed.auth, log: () => {} })
})
afterEach(() => setSystemTime())

const post = (path: string, body: unknown) =>
  api.handle(
    new Request(`http://localhost${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: webOrigin },
      body: JSON.stringify(body),
    }),
  )
const me = (cookie: string) => api.handle(new Request('http://localhost/me', { headers: { cookie } }))
const sessionCookie = (res: Response) =>
  res.headers
    .getSetCookie()
    .filter((cookie) => cookie.startsWith('better-auth.session_token='))
    .map((cookie) => cookie.split(';')[0])
    .join('; ')
const codeOf = async (res: Response) => ((await res.json()) as { code?: string }).code

const ana = { name: 'Ana', email: 'ana@x.com', password: 'correct horse battery' }
const bia = { name: 'Bia', email: 'bia@x.com', password: 'another horse battery' }
const newPassword = 'a brand new passphrase'

const signIn = (person: { email: string; password: string }) =>
  post('/api/auth/sign-in/email', { email: person.email, password: person.password })
const requestReset = (email: string) =>
  post('/api/auth/request-password-reset', { email, redirectTo: `${webOrigin}/reset-password` })
const reset = (token: string | undefined, password = newPassword) =>
  post('/api/auth/reset-password', { ...(token !== undefined && { token }), newPassword: password })
const linkOf = (email: string) => mailed.lastLink('reset', email)

/** Signs `person` up and opens the emailed link: answers the session cookie that link opened. */
const verified = async (person: typeof ana) => {
  await post('/api/auth/sign-up/email', person)
  return sessionCookie(await api.handle(new Request(mailed.lastLink('verification', person.email).url)))
}

describe('POST /api/auth/request-password-reset', () => {
  test('a known and an unknown email get the same status and body; only the known one gets a link', async () => {
    await verified(ana)
    const known = await requestReset(ana.email)
    const unknown = await requestReset('nobody@x.com')

    expect(known.status).toBe(200)
    expect(unknown.status).toBe(known.status)
    expect(await unknown.json()).toEqual(await known.json())
    expect(mailed.outbox.reset.map(({ email }) => email)).toEqual([ana.email])
  })

  test('an account whose email is not yet confirmed gets the same answer as an unknown email', async () => {
    await post('/api/auth/sign-up/email', ana)
    const unconfirmed = await requestReset(ana.email)
    const unknown = await requestReset('nobody@x.com')
    expect(unconfirmed.status).toBe(unknown.status)
    expect(await unconfirmed.json()).toEqual(await unknown.json())
  })

  test('" Ana@X.com " reaches the account ana@x.com', async () => {
    await verified(ana)
    expect((await requestReset(' Ana@X.com ')).status).toBe(200)
    expect(mailed.outbox.reset.map(({ email }) => email)).toEqual([ana.email])
  })

  test('each request sends a new link', async () => {
    await verified(ana)
    await requestReset(ana.email)
    await requestReset(ana.email)
    const [first, second] = mailed.outbox.reset
    expect(first?.token).toBeDefined()
    expect(second?.token).not.toBe(first?.token)
  })
})

describe('the reset link', () => {
  test('works one second before its 30 minutes end', async () => {
    await verified(ana)
    await requestReset(ana.email)
    at(30 * MINUTE - SECOND)
    expect((await reset(linkOf(ana.email).token)).status).toBe(200)
  })

  test('is refused with 400 INVALID_TOKEN one second after its 30 minutes, and the password stays', async () => {
    await verified(ana)
    await requestReset(ana.email)
    at(30 * MINUTE + SECOND)
    const res = await reset(linkOf(ana.email).token)
    expect(res.status).toBe(400)
    expect(await codeOf(res)).toBe('INVALID_TOKEN')
    expect((await signIn(ana)).status).toBe(200)
  })

  test('of two links, the earlier is refused with 400 INVALID_TOKEN and the newer works', async () => {
    await verified(ana)
    await requestReset(ana.email)
    const earlier = linkOf(ana.email).token
    await requestReset(ana.email)
    const newer = linkOf(ana.email).token

    const refused = await reset(earlier)
    expect(refused.status).toBe(400)
    expect(await codeOf(refused)).toBe('INVALID_TOKEN')
    expect((await reset(newer)).status).toBe(200)
    expect((await signIn({ ...ana, password: newPassword })).status).toBe(200)
  })

  test('a used link is refused with 400 INVALID_TOKEN', async () => {
    await verified(ana)
    await requestReset(ana.email)
    const { token } = linkOf(ana.email)
    expect((await reset(token)).status).toBe(200)
    const again = await reset(token, 'yet another passphrase')
    expect(again.status).toBe(400)
    expect(await codeOf(again)).toBe('INVALID_TOKEN')
  })

  test('opened in the browser after it expired or was replaced, leads to the page with error=INVALID_TOKEN, never with a token', async () => {
    await verified(ana)
    await requestReset(ana.email)
    const replaced = linkOf(ana.email).url
    await requestReset(ana.email)
    const expired = linkOf(ana.email).url
    at(30 * MINUTE + SECOND)

    for (const url of [replaced, expired]) {
      const res = await api.handle(new Request(url))
      expect(res.status).toBe(302)
      const location = new URL(res.headers.get('location') ?? '')
      expect(location.origin + location.pathname).toBe(`${webOrigin}/reset-password`)
      expect(location.searchParams.get('error')).toBe('INVALID_TOKEN')
      expect(location.searchParams.has('token')).toBe(false)
    }
  })
})

describe('POST /api/auth/reset-password', () => {
  test('the new password signs in, the old one fails, every earlier session answers 401, and no session is opened', async () => {
    const first = await verified(ana)
    const second = sessionCookie(await signIn(ana))
    await requestReset(ana.email)

    const res = await reset(linkOf(ana.email).token)
    expect(res.status).toBe(200)
    expect(sessionCookie(res)).toBe('')
    for (const cookie of [first, second]) expect((await me(cookie)).status).toBe(401)
    expect((await signIn(ana)).status).toBe(401)
    expect((await signIn({ ...ana, password: newPassword })).status).toBe(200)
  })

  test("another user's sessions survive the reset", async () => {
    await verified(ana)
    const other = await verified(bia)
    await requestReset(ana.email)
    expect((await reset(linkOf(ana.email).token)).status).toBe(200)
    expect((await me(other)).status).toBe(200)
  })

  test.each([
    ['a token no link carried', 'not-a-token'],
    ['no token', undefined],
  ])('%s is refused with 400 INVALID_TOKEN', async (_case, token) => {
    await verified(ana)
    const res = await reset(token)
    expect(res.status).toBe(400)
    expect(await codeOf(res)).toBe('INVALID_TOKEN')
  })

  test.each([
    [7, 'PASSWORD_TOO_SHORT'],
    [129, 'PASSWORD_TOO_LONG'],
  ])('a new password of %p characters is refused with 400 %s, and the link still works', async (length, code) => {
    await verified(ana)
    await requestReset(ana.email)
    const { token } = linkOf(ana.email)

    const refused = await reset(token, 'x'.repeat(length))
    expect(refused.status).toBe(400)
    expect(await codeOf(refused)).toBe(code)
    expect((await signIn(ana)).status).toBe(200)
    expect((await reset(token)).status).toBe(200)
  })
})
