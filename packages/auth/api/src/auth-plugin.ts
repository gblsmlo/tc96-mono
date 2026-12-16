import type { Auth, AuthSession } from '@tc96/auth-config'
import type { Permission } from '@tc96/auth-schemas/access'
import { Elysia } from 'elysia'
import { forbiddenProblem } from './forbidden-problem'
import { PROBLEM_CONTENT_TYPE, unauthorizedProblem } from './unauthorized-problem'

/**
 * Better Auth inside an Elysia app, as the Elysia integration suggests: its handler on `/api/auth/*`, and two macros:
 *
 * - `{ auth: true }`: the route receives `user` and `session`, or answers 401 in Problem Details without running the
 *   handler;
 * - `{ permission: { resource, action } }`: the same, and the role of the user in the session's active
 *   organization must grant that action, or the route answers 403 in Problem Details. The route also receives
 *   `organizationId`, the active organization as a number, which every query of the route must filter by.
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

  type Answer = { set: { headers: Record<string, unknown> }; status: (code: 401 | 403, body: unknown) => unknown }

  // `transform` runs after parsing and before validation, so a caller without a session (or without the permission)
  // gets the 401 (or the 403) and never learns which body, query or params the route would accept (a 422 would); a
  // body that is not JSON still gets the 400 of the parse. A hook that answers skips the app's onAfterHandle, so it
  // sets the content type itself.
  //
  // The read renews a session past half its life and clears an expired one, each with a `Set-Cookie` that goes back
  // with this answer, 401 included: otherwise the browser keeps the old cookie while the database holds the new expiry.
  const requireSession = async ({ set, status }: Answer, request: Request) => {
    const { headers, response: session } = await auth.api.getSession({
      headers: request.headers,
      returnHeaders: true,
    })
    const cookies = headers.getSetCookie()
    if (cookies.length > 0) set.headers['set-cookie'] = cookies
    if (!session) {
      set.headers['content-type'] = PROBLEM_CONTENT_TYPE
      throw status(401, unauthorizedProblem())
    }
    sessions.set(request, session)
    return session
  }

  const forbid = ({ set, status }: Answer, cause: Parameters<typeof forbiddenProblem>[0]) => {
    set.headers['content-type'] = PROBLEM_CONTENT_TYPE
    return status(403, forbiddenProblem(cause))
  }

  /**
   * Asks Better Auth whether the user's role in `organizationId` grants `permission`. The organization is named in
   * the body, taken from the same session object `resolve` hands to the handler: without it, Better Auth would read
   * the session again and check the role in whatever organization is active by then, so a concurrent
   * `set-active` could check the owner role of one organization while the handler runs scoped to another, where the
   * user is a plain member. Better Auth's 401 is a refusal too: the user is no longer a member of that organization
   * (removed after the session was activated, or the organization deleted). Since the organization is always named,
   * Better Auth's 400 (no active organization) cannot happen; like any other failure, it throws, so the app answers
   * 500 and never runs the handler.
   */
  const isGranted = async (request: Request, organizationId: string, { resource, action }: Permission) => {
    const res = await auth.api.hasPermission({
      headers: request.headers,
      body: { organizationId, permissions: { [resource]: [action] } as Record<string, string[]> },
      asResponse: true,
    })
    if (res.status === 401) return false
    if (!res.ok) throw new Error(`authPlugin: hasPermission answered ${res.status}`)
    const { success } = (await res.json()) as { success: boolean }
    return success === true
  }

  const resolveSession = ({ request }: { request: Request }) => {
    const session = sessions.get(request)
    if (!session) throw new Error('authPlugin: no session was read for this request')
    return { user: session.user, session: session.session }
  }

  // Better Auth types `activeOrganizationId` as a string but answers the integer (see `@tc96/auth-config`): the
  // number the domain packages filter by.
  const resolveOrganization = (context: { request: Request }) => {
    const { user, session } = resolveSession(context)
    return { user, session, organizationId: Number(session.activeOrganizationId) }
  }

  return new Elysia({ name: 'better-auth' })
    .all('/api/auth/*', ({ request }) => auth.handler(request), { parse: 'none', detail: { hide: true } })
    .macro({
      auth: {
        async transform(context) {
          await requireSession(context, context.request)
        },
        resolve: resolveSession,
      },
      permission: (permission: Permission) => ({
        async transform(context) {
          const session = await requireSession(context, context.request)
          if (!session.session.activeOrganizationId) throw forbid(context, { reason: 'no-organization' })
          // One read of the active organization for both the check and the scope (`resolveOrganization`).
          if (!(await isGranted(context.request, String(session.session.activeOrganizationId), permission)))
            throw forbid(context, {
              reason: 'missing-permission',
              permission: `${permission.resource}:${permission.action}`,
            })
        },
        resolve: resolveOrganization,
      }),
    })
}
