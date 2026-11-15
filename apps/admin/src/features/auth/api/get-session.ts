import { createServerFn } from '@tanstack/react-start'
import { getRequest, getRequestHeader } from '@tanstack/react-start/server'
import type { AuthFetch } from '@tc96/auth-actions'
import { fetchSessionUser, loginUrl } from '@tc96/auth-actions/server'
import type { User } from '@tc96/users/contract'
import { z } from 'zod'
import { serverEnv } from '../../../server/env'

/** What the guard needs: the signed-in user, or `null`, and where to sign in to come back to `returnTo`. */
export type SessionState = { user: User | null; signInUrl: string }

/** The input of `getSessionFn`: `returnTo`, the path (with its query) of the page asked for. */
export const sessionInput = z.object({ returnTo: z.string().startsWith('/') })

/**
 * `returnTo` made absolute on the admin's origin (`requestUrl`'s). A path that resolves to another host (`//evil`,
 * `/\\evil`, a tab inside `//`) falls back to the admin's home, so the web never sends the visitor elsewhere.
 */
export function absoluteReturnTo(returnTo: string, requestUrl: string): string {
  const { origin } = new URL(requestUrl)
  const url = new URL(returnTo, origin)
  return url.origin === origin ? url.href : `${origin}/`
}

/**
 * The visitor's session, read on the server from the api's `GET /me` with the visitor's cookie. `returnTo` is the
 * path of the page asked for; it is made absolute here, on the admin's own origin, for the web to come back to
 * after signing in. A failure of the api other than 401 throws, for the route's error boundary.
 */
export const getSessionFn = createServerFn({ method: 'GET' })
  .validator(sessionInput)
  .handler(async ({ data }) =>
    readSession({ returnTo: absoluteReturnTo(data.returnTo, getRequest().url), cookie: getRequestHeader('cookie') }),
  )

export async function readSession(
  { returnTo, cookie }: { returnTo: string; cookie: string | undefined },
  { fetch = globalThis.fetch }: { fetch?: AuthFetch } = {},
): Promise<SessionState> {
  const { API_URL, WEB_URL } = serverEnv()
  const user = await fetchSessionUser<User>(API_URL, cookie, { fetch })
  return { user, signInUrl: loginUrl(WEB_URL, { returnTo }) }
}
