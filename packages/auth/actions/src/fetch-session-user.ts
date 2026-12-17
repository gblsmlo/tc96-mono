import type { AuthFetch } from './auth-client'

/**
 * Server handler: the signed-in user, read from the api's `GET /me` (or `path`) with the visitor's `cookie`.
 * `null` only when the api answers 401; any other failed status throws an `Error` that names it.
 *
 * The read may renew the session (or clear an expired one): `onSetCookie` receives every `Set-Cookie` the api
 * answered, on a 200 or a 401, for the caller to send back to the browser. A caller that drops them leaves the
 * browser with the old cookie, which then expires while the database still holds the session.
 */
export async function fetchSessionUser<TUser>(
  apiUrl: string,
  cookie: string | undefined,
  {
    path = '/me',
    fetch = globalThis.fetch,
    onSetCookie,
  }: { path?: string; fetch?: AuthFetch; onSetCookie?: (cookies: string[]) => void } = {},
): Promise<TUser | null> {
  const headers = new Headers()
  if (cookie) headers.set('cookie', cookie)
  const response = await fetch(new URL(path, apiUrl), { headers })
  if (response.status !== 401 && !response.ok)
    throw new Error(`fetchSessionUser: GET ${path} failed with ${response.status}`)
  const cookies = response.headers.getSetCookie()
  if (onSetCookie && cookies.length > 0) onSetCookie(cookies)
  if (response.status === 401) return null
  return (await response.json()) as TUser
}
