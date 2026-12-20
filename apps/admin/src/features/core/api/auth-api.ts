import { createServerOnlyFn } from '@tanstack/react-start'
import { appendResponseHeader, getRequestHeader } from '@tanstack/react-start/server'
import { createAuthClient } from 'better-auth/client'
import { adminClient, organizationClient } from 'better-auth/client/plugins'
import { serverEnv } from '../../../server/env'
import { upstreamFetch } from '../../../server/upstream'

/**
 * A refusal of a Better Auth route: the status, with Better Auth's `code` and `message` when it sent them. Each call of
 * the client answers `{ data, error }`; `error` has this shape.
 */
export type AuthApiError = { status: number; code?: string; message?: string }

/**
 * The typed Better Auth client of the routes the api serves under `/api/auth/*` (the organization plugin's, teams
 * included, and the admin plugin's), which the Eden client of `createApiClient` does not know: their inputs and
 * answers come from Better Auth's own plugin types, never written here (ARCH-APP-06). For the admin's server
 * functions only.
 *
 * It forwards the visitor's `cookie` and the browser's own `Origin`: Better Auth refuses a change carrying a cookie
 * unless its `Origin` is trusted, and the admin never writes one for the browser (the same rule as the sign-out).
 * Every `Set-Cookie` of the answer goes back to the visitor, since a Better Auth route may renew the session or
 * rewrite it with a new active organization. Every call goes through `upstreamFetch`: an api that does not answer in
 * time throws an `UpstreamError`, for the route's error page.
 */
export const createAuthApi = createServerOnlyFn(() => {
  const headers: Record<string, string> = { accept: 'application/json' }
  const cookie = getRequestHeader('cookie')
  const origin = getRequestHeader('origin')
  if (cookie) headers.cookie = cookie
  if (origin) headers.origin = origin
  return createAuthClient({
    baseURL: new URL('/api/auth', serverEnv().API_URL).href,
    plugins: [organizationClient({ teams: { enabled: true } }), adminClient()],
    fetchOptions: {
      // Better Auth types it as Bun's `typeof fetch`, which also carries `preconnect`; it only ever calls it.
      customFetchImpl: upstreamFetch() as typeof globalThis.fetch,
      headers,
      onResponse: ({ response }) => {
        const cookies = response.headers.getSetCookie()
        if (cookies.length > 0) appendResponseHeader('set-cookie', cookies)
      },
    },
  })
})
