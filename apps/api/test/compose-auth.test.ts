import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { createTestDb } from '@tc96/database/testing'
import { createEnv } from '@tc96/env'
import type { LogEvent } from '@tc96/observability'
import { createApiApp } from '../src/app'
import { apiAuthEnv, type ComposeAuthEnv, composeAuth } from '../src/auth-options'
import type { MailSenders } from '../src/utils/mail/log-mailer'

// `composeAuth`, the composition `src/index.ts` runs (AUTH-03): which email senders reach Better Auth for each
// NODE_ENV, the boot warnings of production, and what the request logs keep of a reset link.

const base: ComposeAuthEnv = {
  BETTER_AUTH_SECRET: 'test-secret-at-least-32-characters-long',
  BETTER_AUTH_URL: 'http://localhost:3001',
  WEB_URL: 'http://localhost:3000',
  NODE_ENV: 'development',
}

let db: Awaited<ReturnType<typeof createTestDb>>
beforeAll(async () => {
  db = await createTestDb()
})
afterAll(() => db.$client.close())

let serial = 0
const account = () => {
  serial += 1
  return { name: `Person ${serial}`, email: `compose${serial}@example.com`, password: `correct horse ${serial}` }
}

/** The api on `composeAuth(env)`, with every log event it writes, the composition's included. */
const compose = (env: ComposeAuthEnv, mail?: MailSenders) => {
  const events: LogEvent[] = []
  const log = (event: LogEvent) => void events.push(event)
  const auth = mail ? composeAuth(db, env, log, mail) : composeAuth(db, env, log)
  const app = createApiApp({ db, auth, log })
  const call = async (path: string, body?: unknown) => {
    const res = await app.handle(
      new Request(`http://localhost${path}`, {
        method: body === undefined ? 'GET' : 'POST',
        headers: { 'content-type': 'application/json', origin: base.WEB_URL },
        body: body === undefined ? undefined : JSON.stringify(body),
      }),
    )
    // The request log is written after the response.
    await Bun.sleep(0)
    return res
  }
  return { events, call }
}

const mailEvents = (events: LogEvent[]) => events.filter(({ message }) => message.startsWith('mail (dev, not sent)'))
const warnings = (events: LogEvent[]) => events.filter(({ level }) => level === 'warn').map(({ message }) => message)

describe('composeAuth', () => {
  test.each(['development', 'test'] as const)(
    'with NODE_ENV=%s, injects the log mailer: sign-up logs the link and the email must be verified',
    async (NODE_ENV) => {
      const { events, call } = compose({ ...base, NODE_ENV })
      const person = account()

      const signUp = await call('/api/auth/sign-up/email', person)
      expect(signUp.status).toBe(200)
      expect(signUp.headers.getSetCookie().join()).not.toContain('session_token')
      expect(mailEvents(events)).toEqual([
        expect.objectContaining({ message: `mail (dev, not sent): verification for ${person.email}` }),
      ])
      expect((await call('/api/auth/sign-in/email', person)).status).toBe(403)
      expect(warnings(events)).toEqual([])
    },
    30_000,
  )

  test('with NODE_ENV=production, injects no sender: sign-up signs in at once, nothing is logged, a reset answers 400', async () => {
    const { events, call } = compose({ ...base, NODE_ENV: 'production', AUTH_IP_ADDRESS_HEADERS: ['x-real-ip'] })
    const person = account()

    const signUp = await call('/api/auth/sign-up/email', person)
    expect(signUp.status).toBe(200)
    expect(signUp.headers.getSetCookie().join()).toContain('better-auth.session_token=')
    expect((await call('/api/auth/request-password-reset', { email: person.email })).status).toBe(400)
    expect(mailEvents(events)).toEqual([])
    expect(warnings(events)).toEqual([expect.stringContaining('No email sender')])
  }, 30_000)

  test('a provider passed in wins over the log mailer, and production then warns about no sender', async () => {
    const sent: string[] = []
    const provider: MailSenders = {
      sendVerificationEmail: async ({ user }) => void sent.push(`verification:${user.email}`),
      sendResetPassword: async ({ user }) => void sent.push(`reset:${user.email}`),
      sendInvitationEmail: async ({ email }) => void sent.push(`invitation:${email}`),
    }
    const { events, call } = compose(
      { ...base, NODE_ENV: 'production', AUTH_IP_ADDRESS_HEADERS: ['x-real-ip'] },
      provider,
    )
    const person = account()
    expect((await call('/api/auth/sign-up/email', person)).status).toBe(200)
    expect(sent).toEqual([`verification:${person.email}`])
    expect(mailEvents(events)).toEqual([])
    expect(warnings(events)).toEqual([])
  })

  test('in production, warns at boot about a missing AUTH_IP_ADDRESS_HEADERS and an ignored MAIL_OUTBOX_FILE', () => {
    const { events } = compose({ ...base, NODE_ENV: 'production', MAIL_OUTBOX_FILE: '/tmp/outbox.jsonl' })
    expect(warnings(events)).toEqual([
      expect.stringContaining('No email sender'),
      expect.stringContaining('AUTH_IP_ADDRESS_HEADERS is unset'),
      expect.stringContaining('MAIL_OUTBOX_FILE is ignored in production'),
    ])
  })

  test('outside production, neither warning: the dev rate limit is off and the outbox is used', () => {
    expect(warnings(compose({ ...base, MAIL_OUTBOX_FILE: '/tmp/outbox.jsonl' }).events)).toEqual([])
  })
})

describe('a reset link in the request logs', () => {
  test('the token in GET /api/auth/reset-password/<token> never reaches a log line', async () => {
    const { events, call } = compose(base)
    const person = account()
    await call('/api/auth/sign-up/email', person)
    await call('/api/auth/request-password-reset', { email: person.email })
    const reset = mailEvents(events).find(({ message }) => message.includes('reset for'))
    const url = String(reset?.context?.url)
    const token = new URL(url).pathname.split('/').pop() ?? ''
    expect(token.length).toBeGreaterThan(10)

    const opened = await call(new URL(url).pathname + new URL(url).search)
    expect(opened.status).toBe(302)

    const requestLogs = events.filter(({ message }) => message === 'http.request')
    expect(requestLogs.map(({ context }) => context?.route)).toContain('GET /api/auth/reset-password/[redacted]')
    expect(JSON.stringify(requestLogs)).not.toContain(token)
  })
})

describe('AUTH_IP_ADDRESS_HEADERS', () => {
  const parse = (value: string | undefined) =>
    createEnv({ AUTH_IP_ADDRESS_HEADERS: apiAuthEnv.AUTH_IP_ADDRESS_HEADERS }, { AUTH_IP_ADDRESS_HEADERS: value })

  test('is a comma-separated list of header names, lowercased', () => {
    expect(parse('X-Real-IP').AUTH_IP_ADDRESS_HEADERS).toEqual(['x-real-ip'])
    expect(parse(' cf-connecting-ip , x-real-ip ').AUTH_IP_ADDRESS_HEADERS).toEqual(['cf-connecting-ip', 'x-real-ip'])
    expect(parse(undefined).AUTH_IP_ADDRESS_HEADERS).toBeUndefined()
  })

  test('refuses an empty list or a value that is not a header name', () => {
    for (const value of ['', ' , ', 'x real ip', 'x-real-ip:1'])
      expect(() => parse(value), value).toThrow('AUTH_IP_ADDRESS_HEADERS')
  })
})
