import { notFound, redirect } from '@tanstack/react-router'
import type { User } from '@tc96/users/contract'
import type { MemberRole, WorkspaceAccess, WorkspaceResponse } from '@tc96/workspaces/contract'

/** What the api says about the caller: the user, and the access decision for their workspace. Both `null` when signed out. */
export type AppSession = { user: User | null; access: WorkspaceAccess | null }

/** What a route below `_app` may rely on: a signed-in user with a `ready` workspace and their role in it. */
export type AppContext = { user: User; workspace: WorkspaceResponse; role: MemberRole }

/**
 * The login page of the public web, asking it to return to `path` (the admin path and its query, as the user
 * asked for it). The web follows `redirect` only when it stays inside the admin (ADR-0004).
 */
export function loginUrl(webUrl: string, path: string): string {
  const url = new URL('/login', webUrl)
  url.searchParams.set('redirect', path)
  return url.toString()
}

/** The signed-in user, or a redirect to login that remembers where the user was going (AC-01). */
export function requireUser<TUser>(user: TUser | null | undefined, path: string, webUrl: string): TUser {
  if (!user) throw redirect({ href: loginUrl(webUrl, path) })
  return user
}

/**
 * The guard of `_app`, as a function of the session: no user → login; no workspace yet → onboarding; archived or
 * ambiguous access → no-access (AC-06, AC-11, AC-12); `ready` → the context every screen below reads.
 */
export function resolveAppContext(session: AppSession, { path, webUrl }: { path: string; webUrl: string }): AppContext {
  const user = requireUser(session.user, path, webUrl)
  const access = requireUser(session.access, path, webUrl)
  switch (access.status) {
    case 'first_access':
      throw redirect({ href: '/onboarding' })
    case 'archived':
    case 'unresolved':
      throw redirect({ href: '/no-access' })
    case 'ready':
      return { user, workspace: access.workspace, role: access.role }
  }
}

/**
 * The guard of `/onboarding`, which sits outside `_app` (it must not loop back to itself): only a signed-in user
 * with no workspace yet may see the form. A user with a ready workspace goes to its home (AC-10), and archived or
 * ambiguous access goes to no-access.
 */
export function resolveOnboarding(session: AppSession, { path, webUrl }: { path: string; webUrl: string }): void {
  requireUser(session.user, path, webUrl)
  const access = requireUser(session.access, path, webUrl)
  switch (access.status) {
    case 'first_access':
      return
    case 'archived':
    case 'unresolved':
      throw redirect({ href: '/no-access' })
    case 'ready':
      throw redirect({ href: `/${access.workspace.slug}` })
  }
}

/**
 * The `$slug` segment is only an echo of the session's workspace (ADR-0001 §6): another slug is a page that does
 * not exist, whether or not that workspace does, so it answers like an unknown address (AC-13).
 */
export function assertWorkspaceSlug(slug: string, workspace: Pick<WorkspaceResponse, 'slug'>): void {
  if (slug !== workspace.slug) throw notFound()
}
