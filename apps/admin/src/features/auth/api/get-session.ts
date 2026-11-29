import { createServerFn } from '@tanstack/react-start'
import { getRequest, getRequestHeader, setResponseHeader } from '@tanstack/react-start/server'
import type { AuthFetch } from '@tc96/auth-actions'
import { fetchSessionUser, loginUrl, safeRedirect } from '@tc96/auth-actions/server'
import type { User } from '@tc96/users/contract'
import { z } from 'zod'
import { serverEnv } from '../../../server/env'
import { clearReturnToCookie, readReturnTo, returnToCookie } from './return-to'
import { upstreamFetch } from './upstream'

/**
 * What the guard needs: the signed-in user, or `null`, and the web's sign-in. Without a user, `returnTo` is the page
 * asked for, which `getSessionFn` keeps in the return-to cookie instead of the URL.
 */
export type SessionState = { user: User | null; signInUrl: string; returnTo?: string }

/** The input of `getSessionFn`: `returnTo`, the path (with its query) of the page asked for. */
export const sessionInput = z.object({ returnTo: z.string().startsWith('/') })

/** Longer than any page of the admin needs; a longer `returnTo` falls back to the home. */
const MAX_RETURN_TO_LENGTH = 2048

/**
 * `returnTo` made absolute on the admin's configured origin (`ADMIN_URL`), never on the request's `Host` or
 * `X-Forwarded-*`, which the client controls. Only the path is kept, as it was asked (still encoded).
 *
 * Falls back to the admin's home (`ADMIN_URL/`) when the path is longer than 2048 characters or does not start with
 * `/`. The rest is `safeRedirect` of `@tc96/auth-actions`, the same rule `readReturnTo` applies when it reads the cookie
 * back: a control character or `\`, or a path any of whose percent-decoded forms (decoded until it stops changing, at
 * most 4 times) resolves to another origin or to a pathname that starts with `//` or holds `\`, comes back home. So
 * `//evil`, `/\evil`, `/<tab>/evil`, `/..//evil` (its pathname normalises to `//evil`), `/%2e%2e%2f%2fevil` and the
 * double-encoded `/%252F%252Fevil` all come back home: no reader that decodes the URL again can find another host.
 */
export function absoluteReturnTo(returnTo: string, adminUrl: string): string {
  if (returnTo.length > MAX_RETURN_TO_LENGTH || !returnTo.startsWith('/')) return safeRedirect(null, adminUrl)
  return safeRedirect(returnTo, adminUrl)
}

/**
 * The visitor's session, read on the server from the api's `GET /me` with the visitor's cookie, within
 * `UPSTREAM_TIMEOUT_MS`. A failure of the api other than 401 (an error status, unreachable, too slow) throws, for the
 * route's error boundary. The answer depends on the cookie, so it is `no-store`:
 * no cache may keep one visitor's session for another.
 */
export const getSessionFn = createServerFn({ method: 'GET' })
  .validator(sessionInput)
  .handler(async ({ data }) => {
    setResponseHeader('cache-control', 'no-store')
    const { user, signInUrl, returnTo } = await readSession(getRequest(), data.returnTo)
    if (returnTo) {
      const { RETURN_TO_COOKIE_NAME, ADMIN_URL } = serverEnv()
      setResponseHeader('set-cookie', returnToCookie(RETURN_TO_COOKIE_NAME, returnTo, ADMIN_URL))
    }
    return { user, signInUrl }
  })

/**
 * The session of `request`: its cookie goes to the api; its `Host` and `X-Forwarded-*` are ignored, since the sign-in
 * URL comes back to `returnTo` on `ADMIN_URL`.
 */
export async function readSession(
  request: Request,
  returnTo: string,
  { fetch }: { fetch?: AuthFetch } = {},
): Promise<SessionState> {
  const { API_URL, WEB_URL, ADMIN_URL } = serverEnv()
  const user = await fetchSessionUser<User>(API_URL, request.headers.get('cookie') ?? undefined, {
    fetch: upstreamFetch(fetch),
  })
  const signInUrl = loginUrl(WEB_URL)
  return user ? { user, signInUrl } : { user, signInUrl, returnTo: absoluteReturnTo(returnTo, ADMIN_URL) }
}

/**
 * The page the return-to cookie kept, read once: the cookie is dropped whether it held a page or not. `null` sends the
 * admin's home to its default page.
 */
export const takeReturnToFn = createServerFn({ method: 'GET' }).handler(async () => {
  const { ADMIN_URL, RETURN_TO_COOKIE_NAME } = serverEnv()
  setResponseHeader('cache-control', 'no-store')
  const target = readReturnTo(RETURN_TO_COOKIE_NAME, getRequestHeader('cookie'), ADMIN_URL)
  setResponseHeader('set-cookie', clearReturnToCookie(RETURN_TO_COOKIE_NAME, ADMIN_URL))
  return target
})
