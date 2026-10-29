import { treaty } from '@elysia/eden'
import type { App as Api } from '@tc96/api/app'

/**
 * The typed client of apps/api. The api is another app, so only its `App` type crosses the
 * boundary (MONO-03): the routes, the inputs and the answers are all read from it, and none is
 * written here.
 *
 * Server-only: it reads `API_URL`, and only the server functions of this feature call it, so the
 * api's address never reaches the browser. It stays inside the feature while this is the only one
 * calling the api; with a third consumer it moves to `features/core/` (REACT-ARCH-08).
 */
export const createApiClient = () => treaty<Api>(process.env.API_URL ?? 'http://localhost:3000')
