import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'bun:test'
import { createTestDb } from '@tc96/database/testing'
import { sql } from 'drizzle-orm'
import { createApiApp } from '../src/app'
import { createMailedTestAuth, testAllowedOrigins } from './test-auth'

// The sign-in a browser sends through the api, with the email senders on, as production runs it: valid credentials
// open a session GET /me reads, an unknown email and a wrong password get one refusal, and the sixth attempt after five
// failures of one email is refused. The limit's edges (the window, the IPs, what counts) are proved in
// packages/auth/config/test/sign-in-limit.test.ts; its database, in test/compose-auth.test.ts.

const webOrigin = 'http://localhost:3000'

let db: Awaited<ReturnType<typeof createTestDb>>
beforeAll(async () => {
  db = await createTestDb()
})
afterAll(() => db.$client.close())

let mailed: ReturnType<typeof createMailedTestAuth>
let api: ReturnType<typeof createApiApp>
beforeEach(async () => {
  await db.execute(sql`truncate table users restart identity cascade`)
  mailed = createMailedTestAuth(db)
  api = createApiApp({ db, allowedOrigins: testAllowedOrigins, auth: mailed.auth, log: () => {} })
})

const post = (path: string, body: unknown) =>
  api.handle(
    new Request(`http://localhost${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: webOrigin },
      body: JSON.stringify(body),
    }),
  )
const signIn = (email: string, password: string) => post('/api/auth/sign-in/email', { email, password })
const me = (cookie: string) => api.handle(new Request('http://localhost/me', { headers: { cookie } }))
const sessionCookie = (res: Response) =>
  res.headers
    .getSetCookie()
    .filter((cookie) => cookie.startsWith('better-auth.session_token='))
    .map((cookie) => cookie.split(';')[0])
    .join('; ')
const refusal = async (res: Response) => ({ status: res.status, ...((await res.json()) as object) })

const ana = { name: 'Ana', email: 'ana@x.com', password: 'correct horse battery' }

/** Signs `person` up and opens the emailed link, so the account may sign in. */
const verified = async (person: typeof ana) => {
  await post('/api/auth/sign-up/email', person)
  await api.handle(new Request(mailed.lastLink('verification', person.email).url))
}

describe('POST /api/auth/sign-in/email: valid credentials', () => {
  test('set the session cookie, and GET /me with it answers 200 with the account', async () => {
    await verified(ana)
    const res = await signIn(ana.email, ana.password)
    expect(res.status).toBe(200)
    const cookie = sessionCookie(res)
    expect(cookie).not.toBe('')

    const current = await me(cookie)
    expect(current.status).toBe(200)
    expect(await current.json()).toMatchObject({ name: 'Ana', email: 'ana@x.com' })
  })

  test.each(['ANA@X.COM', '  ana@x.com  ', ' Ana@X.com '])('%p reaches the account ana@x.com', async (email) => {
    await verified(ana)
    const res = await signIn(email, ana.password)
    expect(res.status).toBe(200)
    expect((await me(sessionCookie(res))).status).toBe(200)
  })

  test('an email not yet confirmed is refused with 403 EMAIL_NOT_VERIFIED and no cookie', async () => {
    await post('/api/auth/sign-up/email', ana)
    const res = await signIn(ana.email, ana.password)
    expect(res.status).toBe(403)
    expect(((await res.json()) as { code?: string }).code).toBe('EMAIL_NOT_VERIFIED')
    expect(sessionCookie(res)).toBe('')
  })
})

describe('POST /api/auth/sign-in/email: one refusal', () => {
  test('an unknown email and a wrong password get the same status, code and message, and no cookie', async () => {
    await verified(ana)
    const unknown = await signIn('nobody@x.com', ana.password)
    const wrong = await signIn(ana.email, 'a wrong password')

    expect(sessionCookie(unknown)).toBe('')
    expect(sessionCookie(wrong)).toBe('')
    const expected = await refusal(unknown)
    expect(expected).toMatchObject({ status: 401, code: 'INVALID_EMAIL_OR_PASSWORD' })
    expect(await refusal(wrong)).toEqual(expected)
  })

  test('a wrong password for an email not yet confirmed gets the same refusal, so it tells nothing of the account', async () => {
    await post('/api/auth/sign-up/email', ana)
    const unknown = await refusal(await signIn('nobody@x.com', 'a wrong password'))
    expect(await refusal(await signIn(ana.email, 'a wrong password'))).toEqual(unknown)
  })
})

describe('POST /api/auth/sign-in/email: the limit per email', () => {
  test('after 5 failures, the sixth attempt gets 429 TOO_MANY_ATTEMPTS with the right password, and no cookie', async () => {
    await verified(ana)
    for (let i = 0; i < 5; i += 1) expect((await signIn(ana.email, 'a wrong password')).status).toBe(401)

    const res = await signIn(ana.email, ana.password)
    expect(res.status).toBe(429)
    expect(((await res.json()) as { code?: string }).code).toBe('TOO_MANY_ATTEMPTS')
    expect(sessionCookie(res)).toBe('')
  })
})
