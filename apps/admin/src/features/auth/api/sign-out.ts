export type SignOutDeps = {
  apiUrl: string
  webUrl: string
  cookie?: string | null
  /** The browser's `Origin`: Better Auth refuses a cookie-bearing POST without a trusted one. */
  origin?: string | null
  fetch?: typeof fetch
}

/**
 * Ends the session at the api and says where the user goes next. `setCookies` are the api's `Set-Cookie` lines
 * that clear the session cookie: the caller relays them to the browser, or the cookie would outlive the session.
 * A failed sign-out throws: telling the user they left while the session lives would be worse than an error.
 */
export async function signOut({
  apiUrl,
  webUrl,
  cookie,
  origin,
  fetch: doFetch = fetch,
}: SignOutDeps): Promise<{ setCookies: string[]; redirectTo: string }> {
  const headers = new Headers({ 'content-type': 'application/json' })
  if (cookie) headers.set('cookie', cookie)
  if (origin) headers.set('origin', origin)
  const response = await doFetch(new URL('/api/auth/sign-out', apiUrl), { method: 'POST', headers, body: '{}' })
  if (!response.ok) throw new Error(`sign-out failed with ${response.status}`)
  return { setCookies: response.headers.getSetCookie(), redirectTo: new URL('/login', webUrl).toString() }
}
