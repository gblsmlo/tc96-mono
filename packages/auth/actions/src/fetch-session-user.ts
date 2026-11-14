import type { AuthFetch } from './auth-client'

/**
 * Server handler: the signed-in user, read from the api's `GET /me` (or `path`) with the visitor's `cookie`.
 * `null` only when the api answers 401; any other failed status throws an `Error` that names it.
 */
export async function fetchSessionUser<TUser>(
  apiUrl: string,
  cookie: string | undefined,
  { path = '/me', fetch = globalThis.fetch }: { path?: string; fetch?: AuthFetch } = {},
): Promise<TUser | null> {
  const headers = new Headers()
  if (cookie) headers.set('cookie', cookie)
  const response = await fetch(new URL(path, apiUrl), { headers })
  if (response.status === 401) return null
  if (!response.ok) throw new Error(`fetchSessionUser: GET ${path} failed with ${response.status}`)
  return (await response.json()) as TUser
}
