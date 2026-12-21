import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'bun:test'
import { treaty } from '@elysia/eden'
import { userResponse } from '@tc96/users'
import { sql } from 'drizzle-orm'
import { createApiApp } from '../src/app'
import { createTestDb } from '@tc96/database/testing'
import { createTestAuth, testAllowedOrigins } from './test-auth'

// Better Auth behind the api: its handler on /api/auth/*, and the `auth` macro on GET /me.

let db: Awaited<ReturnType<typeof createTestDb>>
beforeAll(async () => {
  db = await createTestDb()
})
beforeEach(async () => {
  await db.execute(sql`truncate table users restart identity cascade`)
})
afterAll(() => db.$client.close())

const app = () => createApiApp({ db, allowedOrigins: testAllowedOrigins, auth: createTestAuth(db), log: () => {} })
const post = (path: string, body: unknown) =>
  app().handle(
    new Request(`http://localhost${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: 'http://localhost:3000' },
      body: JSON.stringify(body),
    }),
  )
const ada = { name: 'Ada Lovelace', email: 'ada@example.com', password: 'correct horse battery' }

const signUp = async () => {
  const res = await post('/api/auth/sign-up/email', ada)
  const cookie = res.headers.get('set-cookie')
  if (res.status !== 200 || !cookie) throw new Error(`setup: sign-up answered ${res.status}`)
  return cookie
}

describe('/api/auth/*', () => {
  test('signs up a users row and answers a session cookie', async () => {
    const cookie = await signUp()
    expect(cookie).toContain('better-auth.session_token=')
    expect(cookie.toLowerCase()).toContain('httponly')
    // GET /me reads the users row: a fresh user belongs to no organization, so the users routes would answer 403.
    const signedIn = treaty(app(), { headers: { cookie } })
    expect((await signedIn.me.get()).data).toMatchObject({ id: 1, email: ada.email, emailVerified: false })
  })

  test('signs in, and refuses a wrong password with a 401', async () => {
    await signUp()
    expect((await post('/api/auth/sign-in/email', { email: ada.email, password: ada.password })).status).toBe(200)
    expect((await post('/api/auth/sign-in/email', { email: ada.email, password: 'wrong password' })).status).toBe(401)
  })

  test('sign-out ends the session: the same cookie then answers 401', async () => {
    // What the admin's sign-out does, through its /api/auth proxy: POST /api/auth/sign-out with the visitor's cookie.
    const cookie = await signUp()
    const me = () => app().handle(new Request('http://localhost/me', { headers: { cookie } }))
    expect((await me()).status).toBe(200)

    const signedOut = await app().handle(
      new Request('http://localhost/api/auth/sign-out', {
        method: 'POST',
        headers: { cookie, origin: 'http://localhost:3000' },
      }),
    )
    expect(signedOut.status).toBe(200)
    expect((await me()).status).toBe(401)
  })

  test('leaves the other unknown routes to the api: 404 in Problem Details', async () => {
    const res = await app().handle(new Request('http://localhost/nope'))
    expect(res.status).toBe(404)
    expect(res.headers.get('content-type')).toStartWith('application/problem+json')
  })
})

describe('GET /me', () => {
  test('answers the signed-in user, with only the public fields', async () => {
    const cookie = await signUp()
    const res = await app().handle(new Request('http://localhost/me', { headers: { cookie } }))
    expect(res.status).toBe(200)
    const body = (await res.json()) as Record<string, unknown>
    expect(body).toMatchObject({ id: 1, name: ada.name, email: ada.email })
    expect(Object.keys(body).sort()).toEqual(Object.keys(userResponse.shape).sort())
  })

  test('answers 401 in Problem Details without a session', async () => {
    const res = await app().handle(new Request('http://localhost/me'))
    expect(res.status).toBe(401)
    expect(res.headers.get('content-type')).toStartWith('application/problem+json')
    expect((await treaty(app()).me.get()).status).toBe(401)
  })
})
