import type { Auth } from '@tc96/auth'
import type { Database } from '@tc96/database'
import { adoptWorkspace, resolveWorkspaceAccess } from '@tc96/workspaces'
import { Elysia } from 'elysia'
import { authPlugin } from '../auth'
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

/**
 * The `workspace` macro a route opts into with `{ workspace: true }`: the caller's workspace comes from the
 * session only (ADR-0001 §5), never from a slug or an id in the request. It answers 401 without a session and
 * 403 when the access decision is not `ready`; otherwise the handler receives `userId`, `sessionId`,
 * `workspace`, `organizationId` and `role`.
 */
export const workspacePlugin = (db: Database, auth: Auth) =>
  new Elysia({ name: 'workspace' }).use(authPlugin(auth)).macro({
    workspace: {
      // Before validation, so a request with no session is a 401, not a 422 (deny by default).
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
        const access = await accessOf(db, session)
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
