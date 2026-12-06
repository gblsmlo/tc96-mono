import type { AuthFetch } from '@tc96/auth-actions'
import { fetchSessionUser, loginUrl } from '@tc96/auth-actions/server'
import type { User } from '@tc96/users/contract'
import { serverEnv } from '../../../server/env'
import { absoluteReturnTo } from '../lib/return-to'
import { upstreamFetch } from '../../../server/upstream'

/**
 * What the guard needs: the signed-in user, or `null`, and the web's sign-in. Without a user, `returnTo` is the page
 * asked for, which `getSessionFn` keeps in the return-to cookie instead of the URL.
 */
export type SessionState = { user: User | null; signInUrl: string; returnTo?: string }

/**
 * The session of `request`, read from the api's `GET /me` within `UPSTREAM_TIMEOUT_MS`: its cookie goes to the api; its
 * `Host` and `X-Forwarded-*` are ignored, since the sign-in URL comes back to `returnTo` on `ADMIN_URL`. A failure of
 * the api other than 401 (an error status, unreachable, too slow) throws, for the route's error boundary.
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
