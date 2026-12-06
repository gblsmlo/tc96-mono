import type { AuthFetch } from '@tc96/auth-actions'
import { proxyAuthRequest } from '@tc96/auth-actions/server'
import { serverEnv } from '../../../server/env'
import { upstreamFetch } from '../../../server/upstream'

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
