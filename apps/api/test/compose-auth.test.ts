import { afterAll, beforeAll, describe, expect, spyOn, test } from 'bun:test'
import { createTestDb } from '@tc96/database/testing'
import { createEnv } from '@tc96/env'
import type { LogEvent } from '@tc96/observability'
import * as observability from '@tc96/observability/runtime'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createApiApp } from '../src/app'
import { allowedOriginsFrom, apiAuthEnv, type ComposeAuthEnv, composeAuth } from '../src/auth-options'
import type { MailSenders } from '../src/utils/mail/log-mailer'

// `composeAuth`, the composition `src/index.ts` runs (AUTH-03): which email senders reach Better Auth for each
// NODE_ENV, the boot of production (refused without a provider, warnings with one), a sign-up that never tells whether
// an email has an account, and what the request logs keep of a reset link.

const base: ComposeAuthEnv = {
  BETTER_AUTH_SECRET: 'test-secret-at-least-32-characters-long',
  BETTER_AUTH_URL: 'http://localhost:3001',
  WEB_URL: 'http://localhost:3000',
  ADMIN_URL: 'http://localhost:4000',
  NODE_ENV: 'development',
}

let db: Awaited<ReturnType<typeof createTestDb>>
beforeAll(async () => {
  observability.initTracing({ serviceName: 'compose-auth-test' })
  db = await createTestDb()
})
afterAll(() => db.$client.close())

let serial = 0
const account = () => {
  serial += 1
  return { name: `Person ${serial}`, email: `compose${serial}@example.com`, password: `correct horse ${serial}` }
}

let clientSerial = 0

/**
 * The api on `composeAuth(env)`, with every log event it writes, the composition's included. Each call of `compose` is
 * one client IP (`x-real-ip`, read with `AUTH_IP_ADDRESS_HEADERS`): Better Auth keeps its rate-limit counters across
 * instances, so the production tests would otherwise share one bucket.
 */
const compose = (env: ComposeAuthEnv, mail?: MailSenders) => {
  const events: LogEvent[] = []
  const log = (event: LogEvent) => void events.push(event)
  const auth = mail ? composeAuth(db, env, log, mail) : composeAuth(db, env, log)
  const app = createApiApp({ db, auth, allowedOrigins: allowedOriginsFrom(env), log })
  clientSerial += 1
  const ip = `198.51.100.${clientSerial}`
  const call = async (path: string, body?: unknown) => {
    const res = await app.handle(
      new Request(`http://localhost${path}`, {
        method: body === undefined ? 'GET' : 'POST',
        headers: { 'content-type': 'application/json', origin: base.WEB_URL, 'x-real-ip': ip },
        body: body === undefined ? undefined : JSON.stringify(body),
      }),
    )
    // The request log is written after the response.
    await Bun.sleep(0)
    return res
  }
  return { events, call }
}

const silentProvider: MailSenders = {
  sendVerificationEmail: async () => {},
  sendResetPassword: async () => {},
  sendInvitationEmail: async () => {},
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

  test('with NODE_ENV=production and no provider, refuses to boot', () => {
    expect(() => compose({ ...base, NODE_ENV: 'production', AUTH_IP_ADDRESS_HEADERS: ['x-real-ip'] })).toThrow(
      /No email provider/,
    )
  })

  test('in production, an email that has an account signs up with the same answer as a new one', async () => {
    const { call } = compose(
      { ...base, NODE_ENV: 'production', AUTH_IP_ADDRESS_HEADERS: ['x-real-ip'] },
      silentProvider,
    )
    const taken = account()
    await call('/api/auth/sign-up/email', taken)
    const answer = async (res: Response) => {
      const body = (await res.json()) as { token: unknown; user: Record<string, unknown> }
      return {
        status: res.status,
        token: body.token,
        userKeys: Object.keys(body.user).sort(),
        session: res.headers.getSetCookie().join().includes('session_token'),
      }
    }

    const fresh = await answer(await call('/api/auth/sign-up/email', account()))
    const again = await answer(await call('/api/auth/sign-up/email', { ...taken, password: 'another passphrase' }))
    expect(fresh).toEqual({ status: 200, token: null, userKeys: fresh.userKeys, session: false })
    expect(again).toEqual(fresh)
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
    const { events } = compose(
      { ...base, NODE_ENV: 'production', MAIL_OUTBOX_FILE: '/tmp/outbox.jsonl' },
      silentProvider,
    )
    expect(warnings(events)).toEqual([
      expect.stringContaining('AUTH_IP_ADDRESS_HEADERS is unset'),
      expect.stringContaining('MAIL_OUTBOX_FILE is ignored in production'),
    ])
  })

  test('outside production, neither warning: the dev rate limit is off and the outbox is used', () => {
    expect(warnings(compose({ ...base, MAIL_OUTBOX_FILE: '/tmp/outbox.jsonl' }).events)).toEqual([])
  })
})

describe('the failed sign-ins of an email', () => {
  test('are kept in the database: the sixth attempt is refused by a new composeAuth on the same database', async () => {
    const env = { ...base, NODE_ENV: 'development' as const }
    const before = compose(env, silentProvider)
    const person = account()
    for (let i = 0; i < 5; i += 1) {
      const res = await before.call('/api/auth/sign-in/email', { email: person.email, password: 'a wrong password' })
      expect(res.status).toBe(401)
    }

    const restarted = compose(env, silentProvider)
    const refused = await restarted.call('/api/auth/sign-in/email', { email: person.email, password: 'any password' })
    expect(refused.status).toBe(429)
    expect(((await refused.json()) as { code?: string }).code).toBe('TOO_MANY_ATTEMPTS')
  }, 30_000)
})

describe('a reset link in the request logs and spans', () => {
  test('the token in GET /api/auth/reset-password/<token> reaches no log line, span name or span attribute', async () => {
    const { events, call } = compose(base)
    const person = account()
    await call('/api/auth/sign-up/email', person)
    await call('/api/auth/request-password-reset', { email: person.email })
    const reset = mailEvents(events).find(({ message }) => message.includes('reset for'))
    const url = String(reset?.context?.url)
    const token = new URL(url).pathname.split('/').pop() ?? ''
    expect(token.length).toBeGreaterThan(10)

    // The request spans the observability plugin opens, as the SDK keeps them (name and attributes).
    const spans: { name: string; attributes: Record<string, unknown> }[] = []
    const startRequestSpan = observability.startRequestSpan
    const spy = spyOn(observability, 'startRequestSpan').mockImplementation((request) => {
      const started = startRequestSpan(request)
      spans.push(started.span as unknown as { name: string; attributes: Record<string, unknown> })
      return started
    })
    try {
      const opened = await call(new URL(url).pathname + new URL(url).search)
      expect(opened.status).toBe(302)
    } finally {
      spy.mockRestore()
    }

    const requestLogs = events.filter(({ message }) => message === 'http.request')
    expect(requestLogs.map(({ context }) => context?.route)).toContain('GET /api/auth/reset-password/[redacted]')
    expect(JSON.stringify(requestLogs)).not.toContain(token)
    expect(spans.map(({ name, attributes }) => ({ name, path: attributes['url.path'] }))).toEqual([
      { name: 'GET /api/auth/reset-password/[redacted]', path: '/api/auth/reset-password/[redacted]' },
    ])
    expect(JSON.stringify(spans.map(({ name, attributes }) => ({ name, attributes })))).not.toContain(token)
  })
})

describe('the rate limit, with NODE_ENV unset', () => {
  // Better Auth reads process.env.NODE_ENV when it loads, so this runs test/rate-limit-unset-process.ts in a process
  // of its own, without NODE_ENV, from an empty directory (no .env to load one from).
  test('composeAuth turns it on (the env defaults to production), where Better Auth alone would leave it off', async () => {
    const cwd = mkdtempSync(join(tmpdir(), 'tc96-rate-limit-'))
    try {
      const { NODE_ENV: _nodeEnv, TEST: _test, ...rest } = process.env
      const child = Bun.spawn(['bun', join(import.meta.dir, 'rate-limit-unset-process.ts')], {
        cwd,
        env: { ...rest, LOG_LEVEL: 'silent' },
        stdout: 'pipe',
        stderr: 'pipe',
      })
      const [code, stdout, stderr] = await Promise.all([
        child.exited,
        new Response(child.stdout).text(),
        new Response(child.stderr).text(),
      ])
      expect(code, stderr).toBe(0)
      const line = stdout.split('\n').find((text) => text.startsWith('{"processNodeEnv"'))
      if (!line) throw new Error(`no result line in the child's output:\n${stdout}\n${stderr}`)
      expect(JSON.parse(line)).toEqual({
        processNodeEnv: null,
        nodeEnv: 'production',
        composed: { clientA: [200, 200, 200, 429], clientB: 200 },
        bare: { clientA: [200, 200, 200, 200], clientB: 200 },
      })
    } finally {
      rmSync(cwd, { recursive: true, force: true })
    }
  }, 60_000)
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
