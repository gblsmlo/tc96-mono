import { treaty } from '@elysia/eden'
import { createServerOnlyFn } from '@tanstack/react-start'
import { appendResponseHeader, getRequestHeader } from '@tanstack/react-start/server'
import type { App as Api } from '@tc96/api/app'
import { serverEnv } from '../../../server/env'
import { upstreamFetch } from '../../../server/upstream'

/**
 * The typed client of apps/api. The api is another app, so only its `App` type crosses the boundary: the routes, the
 * inputs and the answers are all read from it, and none is written here.
 *
 * Server-only: it reads `API_URL` from the server env, and only server functions call it, so the api's address never
 * reaches the browser. It forwards the visitor's `cookie` (by default, the one of the request being served), because
 * every route of the api it calls requires a session. Each call goes through `apiFetcher`: an api that does not
 * answer within `UPSTREAM_TIMEOUT_MS`, or cannot be reached, comes back as a 503 error carrying the `UpstreamError`,
 * which every caller throws, for the route's error page, instead of holding the loader. Every feature's `api/` reaches
 * it through the core barrel. `createServerOnlyFn` keeps it, and `@tanstack/react-start/server`, out of the browser
 * bundle.
 *
 * With the cookie of the request being served, every `Set-Cookie` the api answers goes back to that visitor's
 * browser, whatever the status: any protected route of the api renews a session read 15 days or more after its expiry
 * was set, and once it has, the guard's next `GET /me` renews nothing, so this answer is the only one carrying the new
 * cookie. A cookie passed in is not the visitor's, and nothing is passed on.
 */
export const createApiClient = createServerOnlyFn((cookie?: string) => {
  const visitorCookie = cookie ?? getRequestHeader('cookie')
  return treaty<Api>(serverEnv().API_URL, {
    headers: visitorCookie ? { cookie: visitorCookie } : {},
    fetcher: cookie === undefined ? visitorFetcher : apiFetcher,
  })
})

/**
 * The `fetch` of every call to the api, with the timeout. Eden types its fetcher as Bun's `typeof fetch`, which also
 * carries `preconnect`; Eden only ever calls it, so the narrower `AuthFetch` of `upstreamFetch` is enough.
 */
const apiFetcher = upstreamFetch() as typeof globalThis.fetch

/** `apiFetcher`, passing every `Set-Cookie` of the answer on to the response of the request being served. */
const visitorFetcher = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const response = await apiFetcher(input, init)
  const cookies = response.headers.getSetCookie()
  if (cookies.length > 0) appendResponseHeader('set-cookie', cookies)
  return response
}) as typeof globalThis.fetch
