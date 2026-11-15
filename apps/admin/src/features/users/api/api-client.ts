import { treaty } from '@elysia/eden'
import { createServerOnlyFn } from '@tanstack/react-start'
import { getRequestHeader } from '@tanstack/react-start/server'
import type { App as Api } from '@tc96/api/app'
import { serverEnv } from '../../../server/env'

/**
 * The typed client of apps/api. The api is another app, so only its `App` type crosses the
 * boundary (MONO-03): the routes, the inputs and the answers are all read from it, and none is
 * written here.
 *
 * Server-only: it reads `API_URL` from the server env, and only the server functions of this
 * feature call it, so the api's address never reaches the browser. It forwards the visitor's
 * `cookie` (by default, the one of the request being served), because every users route of the
 * api requires a session. It stays inside the feature while this is the only one calling the
 * api; with a third consumer it moves to `features/core/` (REACT-ARCH-08). `createServerOnlyFn`
 * keeps it, and `@tanstack/react-start/server`, out of the browser bundle.
 */
export const createApiClient = createServerOnlyFn((cookie: string | undefined = getRequestHeader('cookie')) =>
  treaty<Api>(serverEnv().API_URL, { headers: cookie ? { cookie } : {} }),
)
