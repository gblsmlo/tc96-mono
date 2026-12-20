import { roleSchema } from '@tc96/auth-schemas/access'
import { type AuthApiAnswer, createAuthApi, type Forbidden } from '../../core'
import type { OrganizationPerson, Workspace, WorkspacesView, WorkspaceWrite } from '../lib/workspaces-view'

type StoredId = string | number

type StoredTeam = { id: StoredId; name: string; createdAt: string }

type StoredMember = { userId: StoredId; user: { name: string; email: string } }

type ActiveMember = { userId: StoredId; organizationId: StoredId; role: string }

const failure = (path: string, answer: AuthApiAnswer<unknown>) =>
  new Error(`${path} answered ${answer.status}${answer.ok ? '' : ` ${answer.code ?? ''}`}`.trim())

const forbidden = (reason: Forbidden['reason']): Forbidden => ({ forbidden: true, reason })

const roleOf = (role: string) => {
  const known = roleSchema.safeParse(role)
  return known.success ? known.data : null
}

/**
 * The workspaces of the active organization (Better Auth's `GET /organization/list-teams`), oldest first, each with
 * its members when the person is in it (`GET /organization/list-team-members`), the people of the organization
 * (`GET /organization/list-members`) and the person's own membership (`GET /organization/get-active-member`).
 * Without an active organization it answers `Forbidden` (`no-organization`), and a person who is not a member of it
 * `missing-permission`; any other failure throws.
 */
export async function listWorkspaces(): Promise<WorkspacesView | Forbidden> {
  const api = createAuthApi()
  const [teams, self, members] = await Promise.all([
    api.get<StoredTeam[]>('/organization/list-teams'),
    api.get<ActiveMember>('/organization/get-active-member'),
    api.get<{ members: StoredMember[] }>('/organization/list-members'),
  ])
  if (!teams.ok && teams.status === 400) return forbidden('no-organization')
  if (!teams.ok && teams.status === 403) return forbidden('missing-permission')
  if (!teams.ok) throw failure('GET /organization/list-teams', teams)
  if (!self.ok) throw failure('GET /organization/get-active-member', self)
  if (!members.ok) throw failure('GET /organization/list-members', members)

  const people: OrganizationPerson[] = members.data.members.map(({ userId, user }) => ({
    userId: String(userId),
    name: user.name,
    email: user.email,
  }))
  const personOf = (userId: StoredId) =>
    people.find((person) => person.userId === String(userId)) ?? { userId: String(userId), name: '', email: '' }
  const sorted = [...teams.data].sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
  const workspaces: Workspace[] = await Promise.all(
    sorted.map(async ({ id, name }) => {
      const inside = await api.get<{ userId: StoredId }[]>('/organization/list-team-members', { teamId: String(id) })
      if (!inside.ok && inside.status >= 500) throw failure('GET /organization/list-team-members', inside)
      return { id: String(id), name, members: inside.ok ? inside.data.map(({ userId }) => personOf(userId)) : null }
    }),
  )
  return { workspaces, people, self: { userId: String(self.data.userId), role: roleOf(self.data.role) } }
}

const writeOf = (path: string, answer: AuthApiAnswer<unknown>): WorkspaceWrite => {
  if (answer.ok) return { ok: true }
  if (answer.status >= 500) throw failure(path, answer)
  return { ok: false, forbidden: answer.status === 403, ...(answer.code && { code: answer.code }) }
}

// Better Auth compares a workspace's organization (a string) with the session's active one (a number, see
// `createAuth`) by `===`: every write names the active organization itself, as a string.
const inActiveOrganization = async (path: string, body: (organizationId: string) => Record<string, unknown>) => {
  const api = createAuthApi()
  const active = await api.get<ActiveMember>('/organization/get-active-member')
  if (!active.ok) return writeOf('GET /organization/get-active-member', active)
  return writeOf(`POST ${path}`, await api.post(path, body(String(active.data.organizationId))))
}

/** Creates a workspace in the active organization (`POST /organization/create-team`): `team:create`; its creator joins it. */
export async function createWorkspace(name: string) {
  return inActiveOrganization('/organization/create-team', (organizationId) => ({ name, organizationId }))
}

/** Renames a workspace of the active organization (`POST /organization/update-team`): `team:update`. */
export async function renameWorkspace(input: { teamId: string; name: string }) {
  return inActiveOrganization('/organization/update-team', (organizationId) => ({
    teamId: input.teamId,
    data: { name: input.name, organizationId },
  }))
}

/**
 * Deletes a workspace of the active organization (`POST /organization/remove-team`): `team:delete`. Better Auth
 * refuses to delete the last one.
 */
export async function deleteWorkspace(teamId: string) {
  return inActiveOrganization('/organization/remove-team', (organizationId) => ({ teamId, organizationId }))
}

/**
 * Puts a person of the active organization in a workspace (`POST /organization/add-team-member`): `member:update`.
 * Better Auth refuses someone who is not a member of the organization.
 */
export async function addWorkspaceMember(input: { teamId: string; userId: string }) {
  return inActiveOrganization('/organization/add-team-member', (organizationId) => ({ ...input, organizationId }))
}

/** Takes a person out of a workspace (`POST /organization/remove-team-member`): `member:delete`. */
export async function removeWorkspaceMember(input: { teamId: string; userId: string }) {
  return inActiveOrganization('/organization/remove-team-member', (organizationId) => ({ ...input, organizationId }))
}
