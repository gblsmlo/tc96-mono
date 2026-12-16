import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, setSystemTime, test } from 'bun:test'
import * as schema from '@tc96/database/schemas'
import { createTestDb, type TestDb } from '@tc96/database/testing'
import { type AuthOptions, createAuth } from '../src'

// The limit of failed sign-ins per email of createAuth: 5 failures (401) within 15 minutes, then 429
// TOO_MANY_ATTEMPTS for that email, whatever the password and the IP. Every call goes through `auth.handler`, as a
// browser's would; the failures live in the memory gateway of each instance (no `signInAttempts`).

const BASE_URL = 'http://localhost:3000'
const MINUTE = 60 * 1000
const SECOND = 1000
const SLOW = 30_000

const base = {
  schema,
  secret: 'test-secret-at-least-32-characters-long',
  baseURL: BASE_URL,
  ipAddressHeaders: ['x-real-ip'],
} satisfies AuthOptions

type Auth = ReturnType<typeof createAuth>

let ipSerial = 0
/** A sign-in through `auth`, each from a new client IP unless `ip` is given. */
const signIn = (auth: Auth, email: string, password: string | null, ip = `203.0.113.${++ipSerial % 250}`) =>
  auth.handler(
    new Request(`${BASE_URL}/api/auth/sign-in/email`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-real-ip': ip },
      body: JSON.stringify({ email, password }),
    }),
  )

const signUp = (auth: Auth, person: { name: string; email: string; password: string }) =>
  auth.handler(
    new Request(`${BASE_URL}/api/auth/sign-up/email`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(person),
    }),
  )

const outcome = async (res: Response) => ({ status: res.status, code: ((await res.json()) as { code?: string }).code })

let serial = 0
const account = () => {
  serial += 1
  return { name: `Person ${serial}`, email: `limit${serial}@example.com`, password: `correct horse ${serial}` }
}

/** `count` sign-ins of `email` with a wrong password, each answered 401. */
const fail = async (auth: Auth, email: string, count: number) => {
  for (let i = 0; i < count; i += 1) {
    const res = await signIn(auth, email, 'a wrong password')
    if (res.status !== 401) throw new Error(`setup: a wrong password answered ${res.status}`)
  }
}

const start = new Date(Math.floor(Date.now() / SECOND) * SECOND)
const at = (offset: number) => setSystemTime(new Date(start.getTime() + offset))

let db: TestDb
let auth: Auth
beforeAll(async () => {
  db = await createTestDb()
}, SLOW)
afterAll(() => db.$client.close())
beforeEach(() => {
  at(0)
  auth = createAuth(db, base)
})
afterEach(() => setSystemTime())

describe('the limit of failed sign-ins per email', () => {
  test(
    'after 5 failures, the sixth attempt is refused with 429 TOO_MANY_ATTEMPTS, the right password too',
    async () => {
      const ana = account()
      await signUp(auth, ana)
      await fail(auth, ana.email, 5)

      const refused = await signIn(auth, ana.email, ana.password)
      expect(await outcome(refused)).toEqual({ status: 429, code: 'TOO_MANY_ATTEMPTS' })
      expect(refused.headers.getSetCookie().join()).not.toContain('session_token')
    },
    SLOW,
  )

  test(
    'after 4 failures, the right password still signs in',
    async () => {
      const ana = account()
      await signUp(auth, ana)
      await fail(auth, ana.email, 4)

      const res = await signIn(auth, ana.email, ana.password)
      expect(res.status).toBe(200)
      expect(res.headers.getSetCookie().join()).toContain('better-auth.session_token=')
    },
    SLOW,
  )

  test(
    'the failures come from five IPs and the sixth from another: the limit is the email, from any IP',
    async () => {
      const ana = account()
      await signUp(auth, ana)
      await fail(auth, ana.email, 5)

      expect((await outcome(await signIn(auth, ana.email, ana.password, '198.51.100.250'))).code).toBe(
        'TOO_MANY_ATTEMPTS',
      )
    },
    SLOW,
  )

  test(
    'another email is not affected',
    async () => {
      const ana = account()
      const bia = account()
      await signUp(auth, ana)
      await signUp(auth, bia)
      await fail(auth, ana.email, 5)

      expect((await signIn(auth, bia.email, bia.password)).status).toBe(200)
    },
    SLOW,
  )

  test(
    'an email with spaces and capitals counts as the same email',
    async () => {
      const ana = account()
      await signUp(auth, ana)
      await fail(auth, ana.email, 3)
      await fail(auth, ` ${ana.email.toUpperCase()} `, 2)

      expect((await outcome(await signIn(auth, ana.email, ana.password))).code).toBe('TOO_MANY_ATTEMPTS')
    },
    SLOW,
  )

  test(
    'an unknown email is limited the same way, so the limit tells nothing about the account',
    async () => {
      await fail(auth, 'nobody@example.com', 5)

      expect(await outcome(await signIn(auth, 'nobody@example.com', 'a wrong password'))).toEqual({
        status: 429,
        code: 'TOO_MANY_ATTEMPTS',
      })
    },
    SLOW,
  )

  test(
    'a failure stops counting 15 minutes after it: one second before, the sign-in is refused; one second after, it signs in',
    async () => {
      const ana = account()
      await signUp(auth, ana)
      await fail(auth, ana.email, 5)

      at(15 * MINUTE - SECOND)
      expect((await signIn(auth, ana.email, ana.password)).status).toBe(429)

      at(15 * MINUTE + SECOND)
      expect((await signIn(auth, ana.email, ana.password)).status).toBe(200)
    },
    SLOW,
  )

  test(
    'only a 401 counts: an unverified email (403) and a malformed body (400) never reach the limit',
    async () => {
      const verifying = createAuth(db, { ...base, sendVerificationEmail: async () => {} })
      const ana = account()
      await signUp(verifying, ana)

      for (let i = 0; i < 6; i += 1) expect((await signIn(verifying, ana.email, ana.password)).status).toBe(403)
      for (let i = 0; i < 6; i += 1) expect((await signIn(verifying, ana.email, null)).status).toBe(400)
      expect((await signIn(verifying, ana.email, ana.password)).status).toBe(403)
    },
    SLOW,
  )

  test(
    'the refused attempts are not counted either: the window still ends 15 minutes after the fifth failure',
    async () => {
      const ana = account()
      await signUp(auth, ana)
      await fail(auth, ana.email, 5)

      at(10 * MINUTE)
      for (let i = 0; i < 5; i += 1) expect((await signIn(auth, ana.email, 'a wrong password')).status).toBe(429)

      at(15 * MINUTE + SECOND)
      expect((await signIn(auth, ana.email, ana.password)).status).toBe(200)
    },
    SLOW,
  )
})

describe('a gateway passed to createAuth', () => {
  test(
    'receives the normalized email of each failure, and its count decides the refusal',
    async () => {
      const recorded: string[] = []
      const limited = createAuth(db, {
        ...base,
        signInAttempts: {
          countFailuresSince: async (email) => (email === 'full@example.com' ? 5 : 0),
          recordFailure: async (email) => void recorded.push(email),
        },
      })

      await signIn(limited, ' Someone@Example.com ', 'a wrong password')
      expect(recorded).toEqual(['someone@example.com'])
      expect((await signIn(limited, 'full@example.com', 'a wrong password')).status).toBe(429)
      expect(recorded).toEqual(['someone@example.com'])
    },
    SLOW,
  )
})
