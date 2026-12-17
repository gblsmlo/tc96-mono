import type { InvitationEmailSender, ResetPasswordEmailSender, VerificationEmailSender } from '@tc96/auth-config'
import type { LogEvent } from '@tc96/observability'
import { appendFile } from 'node:fs/promises'

/** The three senders `createAuth` takes (AUTH-03): what the api injects, from a provider or from this log mailer. */
export type MailSenders = {
  sendVerificationEmail: VerificationEmailSender
  sendResetPassword: ResetPasswordEmailSender
  sendInvitationEmail: InvitationEmailSender
}

/**
 * One message the log mailer handed out: what it logs, and one JSON line of the outbox file. The e2e runner
 * (`@tc96/playwright`) reads this shape from the file, so a change here changes its `mailbox` fixture too.
 */
export type OutboxMessage =
  | { kind: 'verification' | 'reset'; to: string; url: string; token: string }
  | { kind: 'invitation'; to: string; url: string; invitationId: string; organizationId: string; role: string }

type Log = (event: LogEvent) => void

/**
 * The web's page that accepts or rejects invitation `id` (`/accept-invitation?id=<id>` on `webUrl`): Better Auth builds
 * no link for an invitation, so every sender, the log mailer or a provider, links here.
 */
export const acceptInvitationUrl = (webUrl: string, id: string) => {
  const url = new URL('/accept-invitation', webUrl)
  url.searchParams.set('id', id)
  return url.href
}

export type LogMailerOptions = {
  /** The api's `NODE_ENV`: the log mailer refuses `production`, where a reset link in the log would hand over the account. */
  nodeEnv: 'development' | 'test' | 'production'
  log: Log
  /** The web's origin, where an invitation links (`acceptInvitationUrl`). */
  webUrl: string
  /** When set, each message is also appended to this file as one JSON line, for the e2e runner to read. */
  outboxFile?: string
}

/**
 * The development mailer: hands no email to anyone, but writes each link to the log (and, with `outboxFile`, to a
 * file), so a developer opens the verification or reset link from the terminal. Never in production: it throws there.
 */
export const createLogMailer = ({ nodeEnv, log, webUrl, outboxFile }: LogMailerOptions): MailSenders => {
  if (nodeEnv === 'production') {
    throw new Error('The log mailer writes reset links to the log: never use it with NODE_ENV=production.')
  }
  const deliver = async (message: OutboxMessage) => {
    const { kind, to, ...rest } = message
    // `token` is left out of the log (the sanitizer would redact it anyway): the link carries it.
    const { token: _token, ...context } = rest as Record<string, unknown>
    log({ level: 'info', message: `mail (dev, not sent): ${kind} for ${to}`, context: { to, ...context } })
    if (outboxFile) await appendFile(outboxFile, `${JSON.stringify(message)}\n`)
  }
  return {
    sendVerificationEmail: ({ user, url, token }) => deliver({ kind: 'verification', to: user.email, url, token }),
    sendResetPassword: ({ user, url, token }) => deliver({ kind: 'reset', to: user.email, url, token }),
    sendInvitationEmail: ({ id, email, role, organization }) =>
      deliver({
        kind: 'invitation',
        to: email,
        url: acceptInvitationUrl(webUrl, String(id)),
        invitationId: String(id),
        organizationId: String(organization.id),
        role,
      }),
  }
}

/** What `NODE_ENV`, `WEB_URL` and the outbox file of the api's env decide. */
export type DevMailerEnv = { NODE_ENV: LogMailerOptions['nodeEnv']; WEB_URL: string; MAIL_OUTBOX_FILE?: string }

/**
 * The senders the api injects when it has no provider: the log mailer outside production. In production it throws,
 * so the api never boots without a provider: without a verification sender, Better Auth signs a new email up at once
 * and answers 422 to one that has an account, which tells anyone whether an email is registered.
 */
export const devMailer = (env: DevMailerEnv, log: Log): MailSenders => {
  if (env.NODE_ENV === 'production') {
    throw new Error(
      'No email provider: with NODE_ENV=production the api needs one, or sign-up would tell whether an email has an account and password reset would not work. Wire a provider in apps/api/src/index.ts (see apps/api/AGENTS.md).',
    )
  }
  return createLogMailer({ nodeEnv: env.NODE_ENV, log, webUrl: env.WEB_URL, outboxFile: env.MAIL_OUTBOX_FILE })
}
