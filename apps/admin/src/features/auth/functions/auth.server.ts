import { appendResponseHeader, getRequest, getRequestHeader, setResponseHeader } from '@tanstack/react-start/server'
import type { AuthFetch } from '@tc96/auth-actions'
import { fetchSessionUser, loginUrl, proxyAuthRequest } from '@tc96/auth-actions/server'
import type { User } from '@tc96/users/contract'
import { serverEnv } from '../../../server/env'
import { upstreamFetch } from '../../../server/upstream'
import type { SessionState } from '../lib/require-session'
import { absoluteReturnTo, clearReturnToCookie, readReturnTo, returnToCookie } from '../lib/return-to.server'

/**
 * The session of `request`, read from the api's `GET /me` within `UPSTREAM_TIMEOUT_MS`: its cookie goes to the api; its
 * `Host` and `X-Forwarded-*` are ignored, since the sign-in URL comes back to `returnTo` on `ADMIN_URL`. A failure of
 * the api other than 401 (an error status, unreachable, too slow) throws, for the route's error boundary.
 * `onSetCookie` receives the session cookies the api answered with the read (renewed, or cleared when expired).
 */
export async function readSession(
  request: Request,
  returnTo: string,
  { fetch, onSetCookie }: { fetch?: AuthFetch; onSetCookie?: (cookies: string[]) => void } = {},
): Promise<SessionState> {
  const { API_URL, WEB_URL, ADMIN_URL } = serverEnv()
  const user = await fetchSessionUser<User>(API_URL, request.headers.get('cookie') ?? undefined, {
    fetch: upstreamFetch(fetch),
    onSetCookie,
  })
  const signInUrl = loginUrl(WEB_URL)
  return user ? { user, signInUrl } : { user, signInUrl, returnTo: absoluteReturnTo(returnTo, ADMIN_URL) }
}

/**
 * Ends the visitor's session on the api's Better Auth (`POST /api/auth/sign-out`), within `UPSTREAM_TIMEOUT_MS`, and
 * answers the `Set-Cookie` values that clear it, for the admin to send back to the browser.
 *
 * The visitor's headers go along as `proxyAuthRequest` forwards them (hop-by-hop ones dropped), so Better Auth still
 * judges the browser's own `Origin` against its trusted origins and still sees the visitor's address: the admin never
 * vouches for a request by writing its own `Origin`. The `content-type` of the server function's call is dropped,
 * since this request has no body. A refusal of the api throws, and so does an api that cannot be reached
 * (`UpstreamError`): the session is still there.
 */
export async function signOutOnApi(request: Request, { fetch }: { fetch?: AuthFetch } = {}): Promise<string[]> {
  const { API_URL, ADMIN_URL } = serverEnv()
  const headers = new Headers(request.headers)
  headers.delete('content-type')
  const signOut = new Request(new URL('/api/auth/sign-out', ADMIN_URL), { method: 'POST', headers })
  const response = await proxyAuthRequest(signOut, API_URL, { fetch: upstreamFetch(fetch) })
  if (!response.ok) throw new Error(`signOutOnApi: sign-out failed with ${response.status}`)
  return response.headers.getSetCookie()
}

/**
 * The guard's answer for the current request. Without a user, the page asked for is kept in the return-to cookie,
 * never in the URL. The session cookie the api answered with the read goes back to the browser too, so a session
 * renewed by the api is renewed in the browser. The answer depends on the cookie, so it is `no-store`: no cache may
 * keep one visitor's session for another.
 */
export async function sessionOfRequest(returnTo: string) {
  setResponseHeader('cache-control', 'no-store')
  const cookies: string[] = []
  const {
    user,
    signInUrl,
    returnTo: kept,
  } = await readSession(getRequest(), returnTo, { onSetCookie: (session) => cookies.push(...session) })
  if (kept) {
    const { RETURN_TO_COOKIE_NAME, ADMIN_URL } = serverEnv()
    cookies.push(returnToCookie(RETURN_TO_COOKIE_NAME, kept, ADMIN_URL))
  }
  if (cookies.length > 0) appendResponseHeader('set-cookie', cookies)
  return { user, signInUrl }
}

/** Ends the current request's session on the api and relays the `Set-Cookie` values that clear it to the browser. */
export async function signOutOfRequest() {
  setResponseHeader('cache-control', 'no-store')
  const cleared = await signOutOnApi(getRequest())
  if (cleared.length > 0) appendResponseHeader('set-cookie', cleared)
}

/**
 * The page the return-to cookie kept, read once: the cookie is dropped whether it held a page or not. `null` sends the
 * admin's home to its default page.
 *
 * Every `Set-Cookie` here is appended, never set: on a page rendered on the server, the guard and the home answer in one
 * response, and setting the header would drop the session cookie the guard passed on.
 */
export function takeReturnTo() {
  const { ADMIN_URL, RETURN_TO_COOKIE_NAME } = serverEnv()
  setResponseHeader('cache-control', 'no-store')
  const target = readReturnTo(RETURN_TO_COOKIE_NAME, getRequestHeader('cookie'), ADMIN_URL)
  appendResponseHeader('set-cookie', clearReturnToCookie(RETURN_TO_COOKIE_NAME, ADMIN_URL))
  return target
}
