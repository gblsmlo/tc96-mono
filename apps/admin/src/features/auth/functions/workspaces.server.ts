import { roleSchema } from '@tc96/auth-schemas/access'
import { type AuthApiError, createAuthApi, type Forbidden } from '../../core'
import type { OrganizationPerson, Workspace, WorkspacesView, WorkspaceWrite } from '../lib/workspaces-view'

type Answer = { error: AuthApiError | null }

const failure = (path: string, error: AuthApiError) =>
  new Error(`${path} answered ${error.status} ${error.code ?? ''}`.trim())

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
    api.organization.listTeams(),
    api.organization.getActiveMember(),
    api.organization.listMembers(),
  ])
  if (teams.error?.status === 400) return forbidden('no-organization')
  if (teams.error?.status === 403) return forbidden('missing-permission')
  if (teams.error) throw failure('GET /organization/list-teams', teams.error)
  if (self.error) throw failure('GET /organization/get-active-member', self.error)
  if (!self.data) throw new Error('GET /organization/get-active-member answered no member')
  if (members.error) throw failure('GET /organization/list-members', members.error)

  const people: OrganizationPerson[] = members.data.members.map(({ userId, user }) => ({
    userId: String(userId),
    name: user.name,
    email: user.email,
  }))
  const personOf = (userId: string | number) =>
    people.find((person) => person.userId === String(userId)) ?? { userId: String(userId), name: '', email: '' }
  const sorted = [...teams.data].sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
  const workspaces: Workspace[] = await Promise.all(
    sorted.map(async ({ id, name }) => {
      const inside = await api.organization.listTeamMembers({ query: { teamId: String(id) } })
      if (inside.error && inside.error.status >= 500) throw failure('GET /organization/list-team-members', inside.error)
      return { id: String(id), name, members: inside.data ? inside.data.map(({ userId }) => personOf(userId)) : null }
    }),
  )
  return { workspaces, people, self: { userId: String(self.data.userId), role: roleOf(self.data.role) } }
}

const writeOf = (path: string, { error }: Answer): WorkspaceWrite => {
  if (!error) return { ok: true }
  if (error.status >= 500) throw failure(path, error)
  return { ok: false, forbidden: error.status === 403, ...(error.code && { code: error.code }) }
}

// Better Auth compares a workspace's organization (a string) with the session's active one (a number, see
// `createAuth`) by `===`: every write names the active organization itself, as a string.
const inActiveOrganization = async (path: string, write: (organizationId: string) => Promise<Answer>) => {
  const active = await createAuthApi().organization.getActiveMember()
  if (active.error) return writeOf('GET /organization/get-active-member', active)
  if (!active.data) throw new Error('GET /organization/get-active-member answered no member')
  return writeOf(`POST ${path}`, await write(String(active.data.organizationId)))
}

/** Creates a workspace in the active organization (`POST /organization/create-team`): `team:create`; its creator joins it. */
export async function createWorkspace(name: string) {
  return inActiveOrganization('/organization/create-team', (organizationId) =>
    createAuthApi().organization.createTeam({ name, organizationId }),
  )
}

/** Renames a workspace of the active organization (`POST /organization/update-team`): `team:update`. */
export async function renameWorkspace(input: { teamId: string; name: string }) {
  return inActiveOrganization('/organization/update-team', (organizationId) =>
    createAuthApi().organization.updateTeam({ teamId: input.teamId, data: { name: input.name, organizationId } }),
  )
}

/**
 * Deletes a workspace of the active organization (`POST /organization/remove-team`): `team:delete`. Better Auth
 * refuses to delete the last one.
 */
export async function deleteWorkspace(teamId: string) {
  return inActiveOrganization('/organization/remove-team', (organizationId) =>
    createAuthApi().organization.removeTeam({ teamId, organizationId }),
  )
}

/**
 * Puts a person of the active organization in a workspace (`POST /organization/add-team-member`): `member:update`.
 * Better Auth refuses someone who is not a member of the organization.
 */
export async function addWorkspaceMember(input: { teamId: string; userId: string }) {
  return inActiveOrganization('/organization/add-team-member', (organizationId) =>
    createAuthApi().organization.addTeamMember({ ...input, organizationId }),
  )
}

/** Takes a person out of a workspace (`POST /organization/remove-team-member`): `member:delete`. */
export async function removeWorkspaceMember(input: { teamId: string; userId: string }) {
  return inActiveOrganization('/organization/remove-team-member', (organizationId) =>
    createAuthApi().organization.removeTeamMember({ ...input, organizationId }),
  )
}
