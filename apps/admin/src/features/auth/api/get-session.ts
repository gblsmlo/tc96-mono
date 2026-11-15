import { createServerFn } from '@tanstack/react-start'
import { getRequest, setResponseHeader } from '@tanstack/react-start/server'
import type { AuthFetch } from '@tc96/auth-actions'
import { fetchSessionUser, loginUrl } from '@tc96/auth-actions/server'
import type { User } from '@tc96/users/contract'
import { z } from 'zod'
import { serverEnv } from '../../../server/env'
import { upstreamFetch } from './upstream'

/** What the guard needs: the signed-in user, or `null`, and where to sign in to come back to the page asked for. */
export type SessionState = { user: User | null; signInUrl: string }

/** The input of `getSessionFn`: `returnTo`, the path (with its query) of the page asked for. */
export const sessionInput = z.object({ returnTo: z.string().startsWith('/') })

// Characters the URL parser rewrites (a tab or newline is dropped, `\` becomes `/`), so `/\evil` or `/<tab>/evil`
// would become `//evil`: a raw path holding one is refused, not repaired.
const REWRITTEN_BY_THE_PARSER = /[\u0000-\u001f\u007f\\]/
/** Longer than any page of the admin needs; a longer `returnTo` falls back to the home. */
const MAX_RETURN_TO_LENGTH = 2048
/** Percent-decodings tried before giving up: a path still changing after these is refused. */
const MAX_DECODINGS = 4

/**
 * `returnTo` made absolute on the admin's configured origin (`ADMIN_URL`), never on the request's `Host` or
 * `X-Forwarded-*`, which the client controls. Only the path is kept, as it was asked (still encoded).
 *
 * Falls back to the admin's home (`ADMIN_URL/`) when the path is longer than 2048 characters, does not start with
 * `/`, or holds a control character or `\`; or when the path or any of its percent-decoded forms (decoded until it
 * stops changing, at most 4 times) resolves to another origin, or to a pathname that starts with `//` or holds `\`.
 * So `//evil`, `/\evil`, `/<tab>/evil`, `/..//evil` (its pathname normalises to `//evil`), `/%2e%2e%2f%2fevil` and
 * the double-encoded `/%252F%252Fevil` all come back home: no reader that decodes the URL again can find another host.
 */
export function absoluteReturnTo(returnTo: string, adminUrl: string): string {
  const { origin } = new URL(adminUrl)
  const home = `${origin}/`
  if (returnTo.length > MAX_RETURN_TO_LENGTH || !returnTo.startsWith('/') || REWRITTEN_BY_THE_PARSER.test(returnTo))
    return home
  const asked = URL.parse(returnTo, origin)
  if (!asked) return home

  let form = returnTo
  for (let decodings = 0; ; decodings += 1) {
    const url = URL.parse(form, origin)
    if (!url || url.origin !== origin || url.pathname.startsWith('//') || url.pathname.includes('\\')) return home
    let next: string
    try {
      next = decodeURIComponent(form)
    } catch {
      return home
    }
    if (next === form) return asked.href
    if (decodings === MAX_DECODINGS) return home
    form = next
  }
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
    return readSession(getRequest(), data.returnTo)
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
  return { user, signInUrl: loginUrl(WEB_URL, { returnTo: absoluteReturnTo(returnTo, ADMIN_URL) }) }
}
