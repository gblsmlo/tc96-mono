import { createServerFn } from '@tanstack/react-start'
import { getRequest, setResponseHeader } from '@tanstack/react-start/server'
import type { AuthFetch } from '@tc96/auth-actions'
import { fetchSessionUser, loginUrl } from '@tc96/auth-actions/server'
import type { User } from '@tc96/users/contract'
import { z } from 'zod'
import { serverEnv } from '../../../server/env'

/** What the guard needs: the signed-in user, or `null`, and where to sign in to come back to the page asked for. */
export type SessionState = { user: User | null; signInUrl: string }

/** The input of `getSessionFn`: `returnTo`, the path (with its query) of the page asked for. */
export const sessionInput = z.object({ returnTo: z.string().startsWith('/') })

// Characters the URL parser rewrites (a tab or newline is dropped, `\` becomes `/`), so `/\evil` or `/<tab>/evil`
// would become `//evil`: a path holding one is refused, not repaired.
const REWRITTEN_BY_THE_PARSER = /[\u0000-\u001f\u007f\\]/

/**
 * `returnTo` made absolute on the admin's configured origin (`ADMIN_URL`), never on the request's `Host` or
 * `X-Forwarded-*`, which the client controls. Only the path is kept. Falls back to the admin's home when the path
 * would leave that origin or could be read as another host by whoever follows it: `//evil`, `/\evil`, a control
 * character, `/..//evil` (whose pathname normalises to `//evil`), or the same in percent-encoding (`/%2F%2Fevil`).
 */
export function absoluteReturnTo(returnTo: string, adminUrl: string): string {
  const { origin } = new URL(adminUrl)
  const home = `${origin}/`
  if (!returnTo.startsWith('/') || REWRITTEN_BY_THE_PARSER.test(returnTo)) return home
  const url = URL.parse(returnTo, origin)
  if (!url || url.origin !== origin) return home
  let decoded: string
  try {
    decoded = decodeURIComponent(url.pathname)
  } catch {
    return home
  }
  if (decoded.startsWith('//') || REWRITTEN_BY_THE_PARSER.test(decoded)) return home
  return url.href
}

/**
 * The visitor's session, read on the server from the api's `GET /me` with the visitor's cookie. A failure of the
 * api other than 401 throws, for the route's error boundary. The answer depends on the cookie, so it is `no-store`:
 * no cache may keep one visitor's session for another.
 */
export const getSessionFn = createServerFn({ method: 'GET' })
  .validator(sessionInput)
  .handler(async ({ data }) => {
    setResponseHeader('cache-control', 'no-store')
    return readSession(getRequest(), data.returnTo)
  })

/**
 * The session of `request`: its cookie goes to the api; its `Host` and `X-Forwarded-*` are ignored, since the sign-in
 * URL comes back to `returnTo` on `ADMIN_URL`.
 */
export async function readSession(
  request: Request,
  returnTo: string,
  { fetch = globalThis.fetch }: { fetch?: AuthFetch } = {},
): Promise<SessionState> {
  const { API_URL, WEB_URL, ADMIN_URL } = serverEnv()
  const user = await fetchSessionUser<User>(API_URL, request.headers.get('cookie') ?? undefined, { fetch })
  return { user, signInUrl: loginUrl(WEB_URL, { returnTo: absoluteReturnTo(returnTo, ADMIN_URL) }) }
}
