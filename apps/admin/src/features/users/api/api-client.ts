import { treaty } from '@elysia/eden'
import { createServerOnlyFn } from '@tanstack/react-start'
import { getRequestHeader } from '@tanstack/react-start/server'
import type { App as Api } from '@tc96/api/app'
import { serverEnv } from '../../../server/env'
import { upstreamFetch } from '../../../server/upstream'

/**
 * The typed client of apps/api. The api is another app, so only its `App` type crosses the boundary: the routes, the
 * inputs and the answers are all read from it, and none is written here.
 *
 * Server-only: it reads `API_URL` from the server env, and only server functions call it, so the api's address never
 * reaches the browser. It forwards the visitor's `cookie` (by default, the one of the request being served), because
 * every route of the api it calls requires a session. Each call goes through `upstreamFetch`: an api that does not
 * answer within `UPSTREAM_TIMEOUT_MS`, or cannot be reached, throws an `UpstreamError`, for the route's error page,
 * instead of holding the loader. It lives in the users feature, and tasks reaches it through
 * that feature's barrel; with a third consumer it moves to a feature of its own that every feature may import.
 * `createServerOnlyFn` keeps it, and `@tanstack/react-start/server`, out of the browser bundle.
 */
export const createApiClient = createServerOnlyFn((cookie: string | undefined = getRequestHeader('cookie')) =>
  treaty<Api>(serverEnv().API_URL, {
    headers: cookie ? { cookie } : {},
    // Eden types its fetcher as Bun's `typeof fetch`, which also carries `preconnect`; it only ever calls it.
    fetcher: upstreamFetch() as typeof globalThis.fetch,
  }),
)
