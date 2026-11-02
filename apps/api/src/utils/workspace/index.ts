import type { Auth } from '@tc96/auth'
import type { Database } from '@tc96/database'
import { adoptWorkspace, resolveWorkspaceAccess } from '@tc96/workspaces'
import { Elysia, status } from 'elysia'
import { authPlugin, type Session, sessionOf, unauthorized } from '../auth'
import { PROBLEM_CONTENT_TYPE, problem } from '../problem'

// What the access decision reads of a Better Auth session: its user and its session row.
type SessionLike = { user: { id: string }; session: { id: string } }

// Better Auth answers every id as a string; `null` when the session has no active workspace.
const activeOrganizationOf = (session: object): number | null => {
  const value = (session as { activeOrganizationId?: string | number | null }).activeOrganizationId
  if (value === null || value === undefined) return null
  const id = Number(value)
  return Number.isInteger(id) ? id : null
}

/**
 * The access decision for a session, read from the database on every call (ADR-0001 §4), so an archive or a
 * role change applies on the next request. A session with no active workspace adopts the only one the user has.
 */
export const accessOf = async (db: Database, { user, session }: SessionLike) => {
  const { adopt, ...access } = await resolveWorkspaceAccess(db, {
    userId: Number(user.id),
    activeOrganizationId: activeOrganizationOf(session),
  })
  if (adopt !== undefined) await adoptWorkspace(db, { sessionId: session.id, organizationId: adopt })
  return access
}

type Access = Awaited<ReturnType<typeof accessOf>>

// A request's access decision, read once: the macro's `transform` (before validation) and its `resolve` both ask, and
// asking twice would repeat the read and the adoption of a session's only workspace.
const decisions = new WeakMap<Request, Promise<{ session: Session; access: Access } | null>>()

const decide = (db: Database, auth: Auth, request: Request) => {
  const cached = decisions.get(request)
  if (cached) return cached
  const read = (async () => {
    const session = await sessionOf(auth, request)
    if (!session) return null
    return { session, access: await accessOf(db, session) }
  })()
  decisions.set(request, read)
  return read
}

/**
 * The `workspace` macro a route opts into with `{ workspace: true }`: the caller's workspace comes from the
 * session only (ADR-0001 §5), never from a slug or an id in the request. It answers 401 without a session and
 * 403 when the access decision is not `ready`; otherwise the handler receives `userId`, `sessionId`,
 * `workspace`, `organizationId` and `role`.
 *
 * Deny by default, in order: both answers come from `transform`, which runs before Elysia validates `body`, `query`
 * and `params`, so an invalid input is a 401 or a 403 for a caller who may not call, and a 422 only for one who may.
 * A request with a body is already a 401 before the body is parsed (the `onParse` hook of `authPlugin`).
 */
export const workspacePlugin = (db: Database, auth: Auth) =>
  new Elysia({ name: 'workspace' }).use(authPlugin(auth)).macro({
    workspace: {
      async transform({ set, request }) {
        const decision = await decide(db, auth, request)
        if (!decision) {
          set.headers['content-type'] = PROBLEM_CONTENT_TYPE
          throw unauthorized()
        }
        if (decision.access.status !== 'ready') {
          set.headers['content-type'] = PROBLEM_CONTENT_TYPE
          throw status(
            403,
            problem(403, 'Forbidden', { code: 'forbidden', detail: `Access is ${decision.access.status}` }),
          )
        }
      },
      async resolve({ set, request }) {
        const decision = await decide(db, auth, request)
        // A resolve that answers skips the app's onAfterHandle, so it sets the content type itself.
        if (!decision) {
          set.headers['content-type'] = PROBLEM_CONTENT_TYPE
          return unauthorized()
        }
        const { session, access } = decision
        if (access.status !== 'ready') {
          set.headers['content-type'] = PROBLEM_CONTENT_TYPE
          return status(403, problem(403, 'Forbidden', { code: 'forbidden', detail: `Access is ${access.status}` }))
        }
        return {
          userId: Number(session.user.id),
          sessionId: session.session.id,
          workspace: access.workspace,
          organizationId: access.workspace.id,
          role: access.role,
        }
      },
    },
  })
