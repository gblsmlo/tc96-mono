import { afterAll, afterEach, beforeAll, describe, expect, spyOn, test } from 'bun:test'
import { createAuth } from '@tc96/auth-config'
import { createTestDb } from '@tc96/database/testing'
import * as schema from '@tc96/database/schemas'
import { verifications } from '@tc96/database/schemas'
import type { LogEvent } from '@tc96/observability'
import { like } from 'drizzle-orm'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createApiApp } from '../src/app'
import { createLogMailer, devMailer, type OutboxMessage } from '../src/utils/mail/log-mailer'

// The email senders the api injects (AUTH-03): the log mailer outside production, nothing in production (with a
// warning at boot), and never a reset link in a production log.

const user = {
  id: '1',
  email: 'ada@example.com',
  name: 'Ada',
  emailVerified: false,
  createdAt: new Date(),
  updatedAt: new Date(),
}

let db: Awaited<ReturnType<typeof createTestDb>>
beforeAll(async () => {
  db = await createTestDb()
})
afterAll(() => db.$client.close())

const capture = () => {
  const events: LogEvent[] = []
  return { events, log: (event: LogEvent) => void events.push(event) }
}

let outboxDir: string | undefined
afterEach(() => {
  if (outboxDir) rmSync(outboxDir, { recursive: true, force: true })
  outboxDir = undefined
})

describe('devMailer outside production', () => {
  test.each(['development', 'test'] as const)('with NODE_ENV=%s, logs each link and sends nothing', async (nodeEnv) => {
    const { events, log } = capture()
    const mail = devMailer({ NODE_ENV: nodeEnv }, log)
    if (!mail) throw new Error('expected the log mailer')

    await mail.sendVerificationEmail({ user, url: 'http://localhost:3001/api/auth/verify-email?token=v1', token: 'v1' })
    await mail.sendResetPassword({ user, url: 'http://localhost:3001/api/auth/reset-password/r1', token: 'r1' })

    expect(events.map(({ level, message }) => ({ level, message }))).toEqual([
      { level: 'info', message: 'mail (dev, not sent): verification for ada@example.com' },
      { level: 'info', message: 'mail (dev, not sent): reset for ada@example.com' },
    ])
    expect(events[0]?.context).toEqual({ to: user.email, url: 'http://localhost:3001/api/auth/verify-email?token=v1' })
    expect(events[1]?.context).toEqual({ to: user.email, url: 'http://localhost:3001/api/auth/reset-password/r1' })
  })

  test('with MAIL_OUTBOX_FILE, appends one JSON line per message', async () => {
    outboxDir = mkdtempSync(join(tmpdir(), 'tc96-outbox-'))
    const outboxFile = join(outboxDir, 'outbox.jsonl')
    const mail = devMailer({ NODE_ENV: 'test', MAIL_OUTBOX_FILE: outboxFile }, capture().log)
    if (!mail) throw new Error('expected the log mailer')

    await mail.sendVerificationEmail({ user, url: 'http://x/verify-email?token=v1', token: 'v1' })
    await mail.sendInvitationEmail(
      // Only the fields the log mailer reads: the rest of Better Auth's invitation data is not its business.
      { id: '7', email: 'bob@example.com', role: 'admin', organization: { id: '3' } } as Parameters<
        typeof mail.sendInvitationEmail
      >[0],
    )

    const lines = readFileSync(outboxFile, 'utf8')
      .trim()
      .split('\n')
      .map((line) => JSON.parse(line) as OutboxMessage)
    expect(lines).toEqual([
      { kind: 'verification', to: user.email, url: 'http://x/verify-email?token=v1', token: 'v1' },
      { kind: 'invitation', to: 'bob@example.com', invitationId: '7', organizationId: '3', role: 'admin' },
    ])
  })
})

describe('in production', () => {
  test('devMailer injects no sender and warns at boot', () => {
    const { events, log } = capture()
    expect(devMailer({ NODE_ENV: 'production', MAIL_OUTBOX_FILE: '/tmp/ignored.jsonl' }, log)).toBeUndefined()
    expect(events).toHaveLength(1)
    expect(events[0]).toMatchObject({ level: 'warn' })
    expect(events[0]?.message).toContain('No email sender')
    expect(events[0]?.message).toContain('apps/api/src/index.ts')
  })

  test('the log mailer refuses to be built', () => {
    expect(() => createLogMailer({ nodeEnv: 'production', log: capture().log })).toThrow(
      /never use it with NODE_ENV=production/,
    )
  })

  test('a password reset request writes no reset link to any log, and creates no reset token', async () => {
    const { events, log } = capture()
    const consoleLines: unknown[][] = []
    const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((method) =>
      spyOn(console, method).mockImplementation((...args: unknown[]) => void consoleLines.push(args)),
    )
    try {
      const auth = createAuth(db, {
        schema,
        secret: 'test-secret-at-least-32-characters-long',
        baseURL: 'http://localhost:3000',
        ...devMailer({ NODE_ENV: 'production' }, log),
      })
      const app = createApiApp({ db, auth, log })
      const post = (path: string, body: unknown) =>
        app.handle(
          new Request(`http://localhost${path}`, {
            method: 'POST',
            headers: { 'content-type': 'application/json', origin: 'http://localhost:3000' },
            body: JSON.stringify(body),
          }),
        )

      expect(
        (await post('/api/auth/sign-up/email', { name: 'Ada', email: user.email, password: 'correct horse battery' }))
          .status,
      ).toBe(200)
      const reset = await post('/api/auth/request-password-reset', { email: user.email })
      expect(reset.status).toBe(400)
    } finally {
      for (const spy of spies) spy.mockRestore()
    }

    const everything = JSON.stringify([events, consoleLines])
    expect(everything).not.toContain('reset-password/')
    expect(everything).not.toContain('mail (dev')
    expect(await db.$count(verifications, like(verifications.identifier, 'reset-password:%'))).toBe(0)
  })
})
