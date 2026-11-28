import { treaty } from '@elysia/eden'
import type { App } from '@tc96/api/app'
import { env } from '../../../env'

/**
 * The typed client of the api, in the browser. The api is another app, so only its `App` type crosses the boundary:
 * the routes, the inputs and the answers are read from it, and none is written here. `credentials: 'include'` sends
 * the session cookie the sign-in set, which every tasks route requires. It stays in this feature while it is the only
 * one calling the api, and moves out when a second one does.
 */
export const api = treaty<App>(env.PUBLIC_API_URL, { fetch: { credentials: 'include' } })
