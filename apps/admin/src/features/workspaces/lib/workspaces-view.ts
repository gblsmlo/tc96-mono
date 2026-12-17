import type { Role } from '@tc96/auth-schemas/access'

/** A person of the active organization, who can be put in a workspace. */
export type OrganizationPerson = { userId: string; name: string; email: string }

/**
 * A workspace of the active organization. `members` is `null` when the person looking is not in it: Better Auth lists
 * the members of a workspace only to someone in it.
 */
export type Workspace = { id: string; name: string; members: OrganizationPerson[] | null }

/**
 * The workspaces screen of the active organization: its workspaces, oldest first, the people of the organization (to
 * pick whom to put in one), and who is looking (their user id and role), so the screen offers each act only to a role
 * that may.
 */
export type WorkspacesView = {
  workspaces: Workspace[]
  people: OrganizationPerson[]
  self: { userId: string; role: Role | null }
}

/** What a write on a workspace answers: done, refused by the role (403), or refused for a reason Better Auth names. */
export type WorkspaceWrite = { ok: true } | { ok: false; forbidden: boolean; code?: string }
