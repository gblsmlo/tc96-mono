import { createAuth } from '@tc96/auth-config'
import * as schema from '@tc96/database/schemas'
import { createTestDb } from '@tc96/database/testing'
import { createApiApp } from '../src/app'
import { allowedOriginsFrom, type AuthEnv, authOptionsFrom } from '../src/auth-options'

/**
 * Run by test/auth-options.test.ts in a process of its own, with `NODE_ENV=development`: Better Auth reads `NODE_ENV`
 * once, when it loads, and skips its own origin check under `test`, so `bun test` alone cannot prove which origins it
 * trusts. Signs up from the web, then signs out with `Origin: <origin>` and the session cookie, as the admin's proxy
 * forwards it, and prints the two statuses as JSON. Usage: `bun test/origin-check-process.ts <origin> <ADMIN_URL>`.
 */
const [origin, adminUrl] = process.argv.slice(2)
if (!origin || !adminUrl) throw new Error('usage: origin-check-process.ts <origin> <ADMIN_URL>')

const env: AuthEnv = {
  BETTER_AUTH_SECRET: 'test-secret-at-least-32-characters-long',
  BETTER_AUTH_URL: 'http://localhost:3001',
  WEB_URL: 'http://localhost:3000',
  ADMIN_URL: adminUrl,
}

const db = await createTestDb()
const app = createApiApp({
  db,
  allowedOrigins: allowedOriginsFrom(env),
  auth: createAuth(db, { schema, ...authOptionsFrom(env) }),
  log: () => {},
})

const signUp = await app.handle(
  new Request('http://localhost/api/auth/sign-up/email', {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: env.WEB_URL },
    body: JSON.stringify({ name: 'Ada Lovelace', email: 'ada@example.com', password: 'correct horse battery' }),
  }),
)
const cookie = signUp.headers
  .getSetCookie()
  .map((value) => value.split(';')[0])
  .join('; ')

const signOut = await app.handle(
  new Request('http://localhost/api/auth/sign-out', { method: 'POST', headers: { cookie, origin } }),
)

console.log(JSON.stringify({ nodeEnv: process.env.NODE_ENV, signUp: signUp.status, signOut: signOut.status }))
await db.$client.close()
