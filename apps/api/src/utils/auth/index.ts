import type { Auth } from '@tc96/auth'
import { Elysia } from 'elysia'
import { PROBLEM_CONTENT_TYPE, problem } from '../problem'

/**
 * Better Auth inside the api, as the Elysia integration suggests: its handler, and an `auth` macro a
 * route opts into with `{ auth: true }` to receive `user` and `session`, or answer 401.
 *
 * The handler takes `/api/auth/*` only, not `.mount(auth.handler)`: a mount without a path claims
 * `/*`, and every unknown route would get Better Auth's 404 instead of a Problem Details one. A
 * mount with a path strips it, and Better Auth no longer finds its `basePath`.
 */
export const authPlugin = (auth: Auth) =>
  new Elysia({ name: 'better-auth' })
    .all('/api/auth/*', ({ request }) => auth.handler(request), { parse: 'none', detail: { hide: true } })
    .macro({
      auth: {
        // Elysia validates before `resolve`; `transform` runs first, so a request with no session is a 401 even
        // when its body or query is invalid (deny by default). A thrown status keeps the answer it carries.
        async transform({ set, status, request: { headers } }) {
          if (await auth.api.getSession({ headers })) return
          set.headers['content-type'] = PROBLEM_CONTENT_TYPE
          throw status(401, problem(401, 'Unauthorized'))
        },
        async resolve({ set, status, request: { headers } }) {
          const session = await auth.api.getSession({ headers })
          // A resolve that answers skips the app's onAfterHandle, so it sets the content type itself.
          if (!session) {
            set.headers['content-type'] = PROBLEM_CONTENT_TYPE
            return status(401, problem(401, 'Unauthorized'))
          }
          return { user: session.user, session: session.session }
        },
      },
    })
