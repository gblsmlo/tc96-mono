import { treaty } from '@elysia/eden'
import type { App as Api } from '@tc96/api/app'
import { serverEnv } from './env'

/**
 * The typed client of apps/api. The api is another app, so only its `App` type crosses the boundary
 * (MONO-03): the routes, the inputs and the answers are all read from it, and none is written here.
 *
 * Server-only: it reads `API_URL` and carries the visitor's session cookie, and only server functions call it,
 * so neither the api's address nor the cookie reaches the browser. The api reads the workspace from the
 * session (ADR-0001 §5), so the client takes no slug.
 */
export const createApiClient = (cookie?: string | null, apiUrl: string = serverEnv().API_URL) =>
  treaty<Api>(apiUrl, { headers: cookie ? { cookie } : undefined })

export type ApiClient = ReturnType<typeof createApiClient>
