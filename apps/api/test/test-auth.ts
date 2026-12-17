import { createAuth } from '@tc96/auth-config'
import type { Database } from '@tc96/database'
import * as schema from '@tc96/database/schemas'

/** The web's and the admin's origins in every test: the api's `allowedOrigins`, and the `Origin` a test's browser sends. */
export const testOrigins = { web: 'http://localhost:3000', admin: 'http://localhost:4000' } as const

/** `createApiApp`'s `allowedOrigins` in a test: the web and the admin, as `allowedOriginsFrom` builds it. */
export const testAllowedOrigins = [testOrigins.web, testOrigins.admin]

const testOptions = { schema, secret: 'test-secret-at-least-32-characters-long', baseURL: 'http://localhost:3000' }

// Fixed options, so no test reads a developer's .env.
export const createTestAuth = (db: Database) => createAuth(db, testOptions)

/** A link the api handed to a sender: the email it went to, the URL to open and its token. */
export type SentLink = { email: string; url: string; token: string }

/**
 * Better Auth as production runs it, with email senders, so an email must be verified before it signs in and a
 * password can be reset. The senders keep every link in `outbox`, by kind, newest last.
 */
export const createMailedTestAuth = (db: Database) => {
  const outbox = { verification: [] as SentLink[], reset: [] as SentLink[] }
  const auth = createAuth(db, {
    ...testOptions,
    sendVerificationEmail: async ({ user, url, token }) =>
      void outbox.verification.push({ email: user.email, url, token }),
    sendResetPassword: async ({ user, url, token }) => void outbox.reset.push({ email: user.email, url, token }),
  })
  const lastLink = (kind: keyof typeof outbox, email: string) => {
    const link = outbox[kind].findLast((message) => message.email === email)
    if (!link) throw new Error(`setup: no ${kind} email for ${email}`)
    return link
  }
  return { auth, outbox, lastLink }
}

/** The account `signedInCookie` signs up, unless a test passes its own. */
export const operator = { name: 'Grace Hopper', email: 'grace@example.com', password: 'correct horse battery' }

type Handles = { handle: (request: Request) => Response | Promise<Response> }

const post = (app: Handles, path: string, body: unknown, cookie?: string) =>
  app.handle(
    new Request(`http://localhost${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: testOrigins.web, ...(cookie && { cookie }) },
      body: JSON.stringify(body),
    }),
  )

// The `name=value` pair of every `set-cookie` of a 200, as a browser would send them back; throws otherwise, so a
// test never runs without the session it asked for.
const cookieOf = (res: Response, step: string) => {
  const cookies = res.headers.getSetCookie()
  if (res.status !== 200 || cookies.length === 0) throw new Error(`setup: ${step} answered ${res.status}`)
  return cookies.map((cookie) => cookie.split(';')[0]).join('; ')
}

/**
 * Signs up through `POST /api/auth/sign-up/email` of `app` and returns the `cookie` header a browser would send back.
 * The new user belongs to no organization: create one (`createOrganization`) or be added to one before calling a
 * route that asks for a permission.
 */
export const signedInCookie = async (
  app: Handles,
  account: { name: string; email: string; password: string } = operator,
) => cookieOf(await post(app, '/api/auth/sign-up/email', account), 'sign-up')

/**
 * Signs in through `POST /api/auth/sign-in/email` of `app`: a new session, which activates the user's oldest
 * organization (`createAuth`), so a user added to one after signing up gets it here.
 */
export const signInCookie = async (app: Handles, { email, password }: { email: string; password: string }) =>
  cookieOf(await post(app, '/api/auth/sign-in/email', { email, password }), 'sign-in')

/**
 * Creates an organization through `POST /api/auth/organization/create` of `app`, as the signed-in `cookie`: its user
 * becomes the owner, and the organization the active one of that session. Returns the organization's id.
 */
export const createOrganization = async (app: Handles, cookie: string, slug: string) => {
  const res = await post(app, '/api/auth/organization/create', { name: slug, slug }, cookie)
  if (res.status !== 200) throw new Error(`setup: organization/create answered ${res.status}`)
  return String(((await res.json()) as { id: string | number }).id)
}
