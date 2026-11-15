import type { Auth, AuthSession } from '@tc96/auth-config'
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
export const authPlugin = (auth: Auth) => {
  // The session read in `transform`, handed to `resolve` of the same request: one `getSession` per request.
  const sessions = new WeakMap<Request, AuthSession>()
  return new Elysia({ name: 'better-auth' })
    .all('/api/auth/*', ({ request }) => auth.handler(request), { parse: 'none', detail: { hide: true } })
    .macro({
      auth: {
        // `transform` runs after parsing and before validation, so a caller without a session gets the 401 and never
        // learns which body, query or params the route would accept (a 422 would); a body that is not JSON still gets
        // the 400 of the parse. A hook that answers skips the app's onAfterHandle, so
        // it sets the content type itself.
        async transform({ set, status, request }) {
          const session = await auth.api.getSession({ headers: request.headers })
          if (!session) {
            set.headers['content-type'] = PROBLEM_CONTENT_TYPE
            throw status(401, unauthorizedProblem())
          }
          sessions.set(request, session)
        },
        resolve({ request }) {
          const session = sessions.get(request)
          if (!session) throw new Error('authPlugin: no session was read for this request')
          return { user: session.user, session: session.session }
        },
      },
    })
}
