import { afterEach, describe, expect, test } from 'bun:test'
import type { LogEvent } from '@tc96/observability'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createLogMailer, devMailer, type OutboxMessage } from '../src/utils/mail/log-mailer'

// The email senders the api injects (AUTH-03): the log mailer outside production; in production, a provider or no
// boot at all, so a reset link never reaches a production log.

const user = {
  id: '1',
  email: 'ada@example.com',
  name: 'Ada',
  emailVerified: false,
  createdAt: new Date(),
  updatedAt: new Date(),
}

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
    const mail = devMailer({ NODE_ENV: nodeEnv, WEB_URL: 'http://localhost:3000' }, log)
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
    const mail = devMailer(
      { NODE_ENV: 'test', WEB_URL: 'http://localhost:3000', MAIL_OUTBOX_FILE: outboxFile },
      capture().log,
    )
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
      {
        kind: 'invitation',
        to: 'bob@example.com',
        url: 'http://localhost:3000/accept-invitation?id=7',
        invitationId: '7',
        organizationId: '3',
        role: 'admin',
      },
    ])
  })
})

describe('in production', () => {
  test('devMailer refuses to boot without a provider, and names where one goes', () => {
    const { events, log } = capture()
    expect(() =>
      devMailer(
        { NODE_ENV: 'production', WEB_URL: 'http://localhost:3000', MAIL_OUTBOX_FILE: '/tmp/ignored.jsonl' },
        log,
      ),
    ).toThrow(/No email provider.*apps\/api\/src\/index\.ts/)
    expect(events).toEqual([])
  })

  test('the log mailer refuses to be built', () => {
    expect(() =>
      createLogMailer({ nodeEnv: 'production', log: capture().log, webUrl: 'http://localhost:3000' }),
    ).toThrow(/never use it with NODE_ENV=production/)
  })
})
