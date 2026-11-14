import type { Auth } from '@tc96/auth-config'
import { Elysia } from 'elysia'
import { PROBLEM_CONTENT_TYPE, unauthorizedProblem } from './unauthorized-problem'

/**
 * Better Auth inside an Elysia app, as the Elysia integration suggests: its handler on `/api/auth/*`, and an `auth`
 * macro a route opts into with `{ auth: true }` to receive `user` and `session`, or answer 401 in Problem Details
 * without running the handler.
 *
 * The handler takes `/api/auth/*` only, not `.mount(auth.handler)`: a mount without a path claims `/*`, and every
 * unknown route would get Better Auth's 404 instead of the app's own. A mount with a path strips it, and Better Auth
 * no longer finds its `basePath`. `parse: 'none'` leaves the body unread, so Better Auth reads the request as it came.
 *
 * Named `'better-auth'`, so `.use(authPlugin(auth))` in several modules registers it once.
 *
 * Better Auth answers every id as a string: `user.id` is `'1'` for the `users` row `1`; take it back with `Number()`.
 */
export const authPlugin = (auth: Auth) =>
  new Elysia({ name: 'better-auth' })
    .all('/api/auth/*', ({ request }) => auth.handler(request), { parse: 'none', detail: { hide: true } })
    .macro({
      auth: {
        async resolve({ set, status, request: { headers } }) {
          const session = await auth.api.getSession({ headers })
          // A resolve that answers skips the app's onAfterHandle, so it sets the content type itself.
          if (!session) {
            set.headers['content-type'] = PROBLEM_CONTENT_TYPE
            return status(401, unauthorizedProblem())
          }
          return { user: session.user, session: session.session }
        },
      },
    })
