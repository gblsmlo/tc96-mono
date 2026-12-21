import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'bun:test'
import { sessions, users } from '@tc96/database/schemas'
import { createTestDb } from '@tc96/database/testing'
import { eq, sql } from 'drizzle-orm'
import { createApiApp } from '../src/app'
import { createMailedTestAuth, testAllowedOrigins } from './test-auth'

// The sign-up a browser sends through the api, with the email senders on, as production runs it: the email is
// normalized, the password is 8 to 128 characters, no session is opened before the email is confirmed, the link signs
// the user in, and a taken email or an invalid field never tells more than a new email would.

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
const signUp = (body: unknown) => post('/api/auth/sign-up/email', body)
const me = (cookie: string) => api.handle(new Request('http://localhost/me', { headers: { cookie } }))
const sessionCookie = (res: Response) =>
  res.headers
    .getSetCookie()
    .filter((cookie) => cookie.startsWith('better-auth.session_token='))
    .map((cookie) => cookie.split(';')[0])
    .join('; ')

const ana = { name: 'Ana', email: 'ana@x.com', password: 'correct horse battery' }
const accounts = () => db.select({ email: users.email }).from(users)

/** The status and body of `res`, with the generated id and dates of a user left out. */
const answerOf = async (res: Response) => {
  const body = (await res.json()) as { token?: unknown; user?: Record<string, unknown> }
  const { id: _id, createdAt: _created, updatedAt: _updated, ...user } = body.user ?? {}
  return { status: res.status, token: body.token, user, cookie: sessionCookie(res) }
}

describe('POST /api/auth/sign-up/email: the account', () => {
  test('" Ana@X.com " signs up the account ana@x.com', async () => {
    expect((await signUp({ ...ana, email: ' Ana@X.com ' })).status).toBe(200)
    expect(await accounts()).toEqual([{ email: 'ana@x.com' }])
  })

  test('" Ana@X.com " and ana@x.com reach one account: the second sign-up creates no row', async () => {
    await signUp({ ...ana, email: ' Ana@X.com ' })
    expect((await signUp(ana)).status).toBe(200)
    expect(await accounts()).toEqual([{ email: 'ana@x.com' }])
  })

  test('an email in capitals is the taken lower-case account: the same answer as a new email, and no second row', async () => {
    await signUp(ana)
    const taken = await answerOf(await signUp({ ...ana, email: 'ANA@X.COM' }))
    const fresh = await answerOf(await signUp({ ...ana, email: 'bia@x.com' }))
    expect(taken).toEqual({ ...fresh, user: { ...fresh.user, email: 'ana@x.com' } })
    expect((await accounts()).map(({ email }) => email).sort()).toEqual(['ana@x.com', 'bia@x.com'])
  })

  test.each([
    [7, 'PASSWORD_TOO_SHORT'],
    [129, 'PASSWORD_TOO_LONG'],
  ])('a password of %p characters is refused with 400 %s and creates no account', async (length, code) => {
    const res = await signUp({ ...ana, password: 'x'.repeat(length) })
    expect(res.status).toBe(400)
    expect(((await res.json()) as { code?: string }).code).toBe(code)
    expect(await accounts()).toEqual([])
  })

  test.each([8, 128])('a password of %p characters is accepted', async (length) => {
    expect((await signUp({ ...ana, password: 'x'.repeat(length) })).status).toBe(200)
    expect(await accounts()).toEqual([{ email: 'ana@x.com' }])
  })
})

describe('POST /api/auth/sign-up/email: the email confirmation', () => {
  test('the sign-up opens no session: no cookie, no session row', async () => {
    const res = await signUp(ana)
    expect(res.status).toBe(200)
    expect(((await res.json()) as { token: unknown }).token).toBeNull()
    expect(sessionCookie(res)).toBe('')
    expect(await db.$count(sessions)).toBe(0)
  })

  test('opening the emailed link signs the user in: GET /me answers 200 with the account', async () => {
    await signUp({ ...ana, email: ' Ana@X.com ' })
    const link = mailed.lastLink('verification', 'ana@x.com')

    const opened = await api.handle(new Request(link.url))
    expect(opened.status).toBe(302)
    const cookie = sessionCookie(opened)
    expect(cookie).not.toBe('')
    const res = await me(cookie)
    expect(res.status).toBe(200)
    expect(await res.json()).toMatchObject({ name: 'Ana', email: 'ana@x.com' })
    const [row] = await db.select({ verified: users.emailVerified }).from(users).where(eq(users.email, 'ana@x.com'))
    expect(row?.verified).toBe(true)
  })
})

describe('POST /api/auth/sign-up/email: the refusals', () => {
  test('a taken email gets the same status and body as a new one, and sends no link', async () => {
    await signUp(ana)
    const sent = mailed.outbox.verification.length
    const taken = await answerOf(await signUp({ ...ana, name: 'Ana', password: 'another passphrase' }))
    const fresh = await answerOf(await signUp({ ...ana, email: 'bia@x.com' }))
    expect(taken).toEqual({ ...fresh, user: { ...fresh.user, email: 'ana@x.com' } })
    expect(mailed.outbox.verification.map(({ email }) => email).slice(sent)).toEqual(['bia@x.com'])
  })

  test('a taken email never changes the account: the first password still signs in once verified', async () => {
    await signUp(ana)
    await signUp({ ...ana, password: 'another passphrase' })
    await api.handle(new Request(mailed.lastLink('verification', ana.email).url))

    expect((await post('/api/auth/sign-in/email', { email: ana.email, password: ana.password })).status).toBe(200)
    expect((await post('/api/auth/sign-in/email', { email: ana.email, password: 'another passphrase' })).status).toBe(
      401,
    )
  })

  test.each([
    ['an invalid email', { ...ana, email: 'ana@' }, 'email'],
    ['no email', { name: ana.name, password: ana.password }, 'email'],
    ['no name', { email: ana.email, password: ana.password }, 'name'],
    ['no password', { name: ana.name, email: ana.email }, 'password'],
  ])('%s is refused with 400, names the field, creates no account and sends no link', async (_case, body, field) => {
    const res = await signUp(body)
    expect(res.status).toBe(400)
    const { code, message } = (await res.json()) as { code?: string; message?: string }
    expect(`${code} ${message}`.toLowerCase()).toContain(field)
    expect(await accounts()).toEqual([])
    expect(mailed.outbox.verification).toEqual([])
  })
})
