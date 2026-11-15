import { createAuth } from '@tc96/auth-config'
import type { Database } from '@tc96/database'
import * as schema from '@tc96/database/schemas'

// Fixed options, so no test reads a developer's .env.
export const createTestAuth = (db: Database) =>
  createAuth(db, { schema, secret: 'test-secret-at-least-32-characters-long', baseURL: 'http://localhost:3000' })

/** The account `signedInCookie` signs up, unless a test passes its own. */
export const operator = { name: 'Grace Hopper', email: 'grace@example.com', password: 'correct horse battery' }

/**
 * Signs up through `POST /api/auth/sign-up/email` of `app` and returns the `cookie` header a browser would send back:
 * the `name=value` pair of every `set-cookie` of the answer. Throws when the sign-up fails, so a test never runs
 * without the session it asked for.
 */
export const signedInCookie = async (
  app: { handle: (request: Request) => Response | Promise<Response> },
  account: { name: string; email: string; password: string } = operator,
) => {
  const res = await app.handle(
    new Request('http://localhost/api/auth/sign-up/email', {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: 'http://localhost:3000' },
      body: JSON.stringify(account),
    }),
  )
  const cookies = res.headers.getSetCookie()
  if (res.status !== 200 || cookies.length === 0) throw new Error(`setup: sign-up answered ${res.status}`)
  return cookies.map((cookie) => cookie.split(';')[0]).join('; ')
}
