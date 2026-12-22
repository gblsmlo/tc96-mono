import { createAuth } from '@tc96/auth-config'
import * as schema from '@tc96/database/schemas'
import { createTestDb } from '@tc96/database/testing'
import { createEnv, logEnv } from '@tc96/env'
import { createApiApp } from '../src/app'
import { allowedOriginsFrom, composeAuth } from '../src/auth-options'
import type { MailSenders } from '../src/auth-mailer'

/**
 * Run by test/compose-auth.test.ts in a process of its own, with `NODE_ENV` unset (and from a directory with no
 * `.env`): Better Auth reads `process.env.NODE_ENV` once, when it loads, so `bun test` (which sets `test`) cannot show
 * what a deployment without the variable gets. Asks a password reset four times from one client IP and once from
 * another, through `composeAuth` (the api's env defaults NODE_ENV to production) and through a bare `createAuth`,
 * and prints the statuses as JSON.
 */
const { NODE_ENV } = createEnv({ NODE_ENV: logEnv.NODE_ENV })

const env = {
  BETTER_AUTH_SECRET: 'test-secret-at-least-32-characters-long',
  BETTER_AUTH_URL: 'http://localhost:3001',
  WEB_URL: 'http://localhost:3000',
  ADMIN_URL: 'http://localhost:4000',
  AUTH_IP_ADDRESS_HEADERS: ['x-real-ip'],
  NODE_ENV,
}
const mail: MailSenders = {
  sendVerificationEmail: async () => {},
  sendResetPassword: async () => {},
  sendInvitationEmail: async () => {},
}

const db = await createTestDb()
const statuses = async (app: { handle: (request: Request) => Response | Promise<Response> }) => {
  const reset = async (ip: string) =>
    (
      await app.handle(
        new Request('http://localhost/api/auth/request-password-reset', {
          method: 'POST',
          headers: { 'content-type': 'application/json', origin: env.WEB_URL, 'x-real-ip': ip },
          body: JSON.stringify({ email: 'nobody@example.com' }),
        }),
      )
    ).status
  const clientA: number[] = []
  for (let i = 0; i < 4; i += 1) clientA.push(await reset('203.0.113.10'))
  return { clientA, clientB: await reset('198.51.100.20') }
}

const composed = await statuses(
  createApiApp({
    db,
    allowedOrigins: allowedOriginsFrom(env),
    auth: composeAuth(db, env, () => {}, mail),
    log: () => {},
  }),
)
const bare = await statuses(
  createApiApp({
    db,
    allowedOrigins: allowedOriginsFrom(env),
    auth: createAuth(db, {
      schema,
      secret: env.BETTER_AUTH_SECRET,
      baseURL: env.BETTER_AUTH_URL,
      trustedOrigins: [env.WEB_URL],
      ipAddressHeaders: env.AUTH_IP_ADDRESS_HEADERS,
      ...mail,
    }),
    log: () => {},
  }),
)

console.log(JSON.stringify({ processNodeEnv: process.env.NODE_ENV ?? null, nodeEnv: NODE_ENV, composed, bare }))
await db.$client.close()
