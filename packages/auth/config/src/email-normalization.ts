import { normalizeEmail } from '@tc96/auth-schemas/validators'

/** The routes whose body carries the email of an account: sign-up, sign-in and a reset request. */
const ROUTES_WITH_EMAIL: ReadonlySet<string> = new Set(['/sign-up/email', '/sign-in/email', '/request-password-reset'])

/**
 * The body of a request to `path` with its email normalized (`normalizeEmail`), for the routes that look an account
 * up by email; `undefined` for any other route or a body with no string email, which Better Auth then validates as it
 * came. Better Auth lowers the case on sign-up and sign-in but refuses the spaces, and the reset request does neither.
 */
export const bodyWithNormalizedEmail = (path: string | undefined, body: unknown) => {
  if (!path || !ROUTES_WITH_EMAIL.has(path)) return undefined
  if (typeof body !== 'object' || body === null || !('email' in body) || typeof body.email !== 'string')
    return undefined
  return { ...body, email: normalizeEmail(body.email) }
}
