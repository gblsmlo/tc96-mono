import * as schema from '@tc96/database/schemas'
import { createTestDb } from '@tc96/database/testing'
import { createAuth } from '../src'

/**
 * Run by test/rate-limit.test.ts in a process of its own, with `NODE_ENV=production`: Better Auth turns its rate
 * limit on only in production, reading `NODE_ENV` once when it loads. Calls the endpoint four times from client A
 * (the default rules allow three: a minute for a password reset, ten seconds for a sign-in), then once from client B,
 * each client named by its `x-real-ip`, and prints the statuses as JSON.
 * Usage: `bun test/rate-limit-process.ts <reset|sign-in> [ipAddressHeaders, comma-separated]`.
 */
const [endpoint, headers] = process.argv.slice(2)
const ipAddressHeaders = headers ? headers.split(',') : undefined
const calls = {
  reset: { path: '/request-password-reset', body: { email: 'nobody@example.com' } },
  'sign-in': { path: '/sign-in/email', body: { email: 'nobody@example.com', password: 'not the password' } },
}
if (endpoint !== 'reset' && endpoint !== 'sign-in') throw new Error(`unknown endpoint: ${endpoint}`)
const { path, body } = calls[endpoint]

const BASE_URL = 'http://localhost:3001'
const db = await createTestDb()
const auth = createAuth(db, {
  schema,
  secret: 'test-secret-at-least-32-characters-long',
  baseURL: BASE_URL,
  trustedOrigins: [BASE_URL],
  sendResetPassword: async () => {},
  ...(ipAddressHeaders && { ipAddressHeaders }),
})

const callFrom = async (ip: string) =>
  (
    await auth.handler(
      new Request(`${BASE_URL}/api/auth${path}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: BASE_URL, 'x-real-ip': ip },
        body: JSON.stringify(body),
      }),
    )
  ).status

const clientA: number[] = []
for (let i = 0; i < 4; i += 1) clientA.push(await callFrom('203.0.113.10'))
const clientB = await callFrom('198.51.100.20')

console.log(JSON.stringify({ nodeEnv: process.env.NODE_ENV, clientA, clientB }))
await db.$client.close()
