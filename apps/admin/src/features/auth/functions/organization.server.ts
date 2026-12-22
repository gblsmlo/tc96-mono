import { type Role, roleSchema } from '@tc96/auth-schemas/access'
import { organizationSlug, pendingInvitations } from '@tc96/auth-schemas/organization'
import { type AuthApiError, createAuthApi, type Forbidden } from '../../core'
import type { Member, MembersView } from '../lib/organization-members'
import type { OrganizationState, OrganizationSummary } from '../lib/organization-state'
import type { OrganizationWrite } from '../lib/organization-write'
import type { InvitationsView } from '../lib/pending-invitations'

type Answer = { error: AuthApiError | null }

const failure = (path: string, error: AuthApiError) =>
  new Error(`${path} answered ${error.status} ${error.code ?? ''}`.trim())

const summaryOf = ({ id, name, slug }: { id: string | number; name: string; slug: string }): OrganizationSummary => ({
  id: String(id),
  name,
  slug,
})

/**
 * The organizations of the signed-in person (Better Auth's `GET /organization/list`) and the active one of the session
 * (`GET /get-session`; the id comes back as a number, see `createAuth`). Any refusal throws, for the route's error
 * page: the guard reads this only after the session was found.
 */
export async function readOrganizations(): Promise<OrganizationState> {
  const api = createAuthApi()
  const [list, session] = await Promise.all([api.organization.list(), api.getSession()])
  if (list.error) throw failure('GET /organization/list', list.error)
  if (session.error) throw failure('GET /get-session', session.error)
  const active = session.data?.session.activeOrganizationId
  return { organizations: list.data.map(summaryOf), activeOrganizationId: active ? String(active) : null }
}

/**
 * Creates an organization named `name` (Better Auth's `POST /organization/create`): the person becomes its owner
 * (`creatorRole`) and the organization the active one of the session. Answers the organization, or `'refused'` with
 * Better Auth's code when it refused (a person not allowed to create one, a slug taken).
 */
export async function createOrganization(name: string, suffix = crypto.randomUUID().slice(0, 8)) {
  const { data, error } = await createAuthApi().organization.create({ name, slug: organizationSlug(name, suffix) })
  if (error) {
    if (error.status >= 500) throw failure('POST /organization/create', error)
    return { refused: true as const, code: error.code }
  }
  return summaryOf(data)
}

/**
 * Makes `organizationId` the active organization of the session (`POST /organization/set-active`). Better Auth
 * refuses an organization the person is not a member of (403): that answers `'refused'`, and the session keeps the
 * one it had.
 */
export async function setActiveOrganization(organizationId: string) {
  const { data, error } = await createAuthApi().organization.setActive({ organizationId })
  if (error) {
    if (error.status >= 500) throw failure('POST /organization/set-active', error)
    return 'refused' as const
  }
  if (!data) throw new Error('POST /organization/set-active answered no organization')
  return summaryOf(data)
}

const forbidden = (reason: Forbidden['reason']): Forbidden => ({ forbidden: true, reason })

const refusedRead = (path: string, error: AuthApiError): Forbidden => {
  if (error.status === 400) return forbidden('no-organization')
  if (error.status === 403) return forbidden('missing-permission')
  throw failure(path, error)
}

const roleOf = (role: string | undefined) => {
  const known = role === undefined ? undefined : roleSchema.safeParse(role)
  return known?.success ? known.data : null
}

/**
 * The pending invitations of the active organization (`GET /organization/list-invitations`) and the person's role in
 * it (`GET /organization/get-active-member`), so the screen offers to invite and to cancel only to a role that may.
 * Without an active organization it answers `Forbidden` (`no-organization`), and a person who is not a member of it
 * `missing-permission`; any other failure throws.
 */
export async function listInvitations(now = new Date()): Promise<InvitationsView | Forbidden> {
  const api = createAuthApi()
  const [list, member] = await Promise.all([api.organization.listInvitations(), api.organization.getActiveMember()])
  if (list.error) return refusedRead('GET /organization/list-invitations', list.error)
  const invitations = list.data.map(({ id, email, role, status, expiresAt }) => ({
    id: String(id),
    email,
    role,
    status,
    expiresAt: new Date(expiresAt).toISOString(),
  }))
  return { invitations: pendingInvitations(invitations, now), role: roleOf(member.data?.role) }
}

/**
 * The members of the active organization, with their role (`GET /organization/list-members`, which Better Auth reads
 * only for the session's active organization), and the person's own membership (`GET /organization/get-active-member`).
 * Without an active organization it answers `Forbidden` (`no-organization`), and a person who is not a member of it
 * `missing-permission`; any other failure throws.
 */
export async function listMembers(): Promise<MembersView | Forbidden> {
  const api = createAuthApi()
  const [list, self] = await Promise.all([api.organization.listMembers(), api.organization.getActiveMember()])
  if (list.error) return refusedRead('GET /organization/list-members', list.error)
  const members: Member[] = [...list.data.members]
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
    .map(({ id, role, user }) => ({ id: String(id), role, name: user.name, email: user.email }))
  return { members, self: self.data ? { id: String(self.data.id), role: roleOf(self.data.role) } : null }
}

const writeOf = (path: string, { error }: Answer): OrganizationWrite => {
  if (!error) return { ok: true }
  if (error.status >= 500) throw failure(path, error)
  return { ok: false, forbidden: error.status === 403, ...(error.code && { code: error.code }) }
}

/**
 * Invites `email` to the active organization with `role` (`POST /organization/invite-member`): Better Auth hands the
 * invitation to the api's sender, which links to the web's accept page. Only a role with `invitation:create` may
 * (`ROLE_GRANTS`), and Better Auth refuses an email already invited or already a member.
 */
export async function inviteMember(input: { email: string; role: Role }) {
  return writeOf('POST /organization/invite-member', await createAuthApi().organization.inviteMember(input))
}

/** Cancels a pending invitation of the active organization (`POST /organization/cancel-invitation`): `invitation:cancel`. */
export async function cancelInvitation(invitationId: string) {
  return writeOf(
    'POST /organization/cancel-invitation',
    await createAuthApi().organization.cancelInvitation({ invitationId }),
  )
}

// Better Auth's update-member-role and remove-member compare the member's organization (a string) with the session's
// active one (a number, see `createAuth`) by `===`, and refuse every call that leaves `organizationId` out: the write
// names the active organization itself, as a string.
const inActiveOrganization = async (path: string, write: (organizationId: string) => Promise<Answer>) => {
  const active = await createAuthApi().organization.getActiveMember()
  if (active.error) return writeOf('GET /organization/get-active-member', active)
  if (!active.data) throw new Error('GET /organization/get-active-member answered no member')
  return writeOf(`POST ${path}`, await write(String(active.data.organizationId)))
}

/**
 * Gives a member of the active organization another role (`POST /organization/update-member-role`): `member:update`
 * (`ROLE_GRANTS`). Better Auth also refuses an admin who changes an owner or makes someone owner.
 */
export async function updateMemberRole(input: { memberId: string; role: Role }) {
  return inActiveOrganization('/organization/update-member-role', (organizationId) =>
    createAuthApi().organization.updateMemberRole({ ...input, organizationId }),
  )
}

/**
 * Removes a member from the active organization (`POST /organization/remove-member`): `member:delete`
 * (`ROLE_GRANTS`). Better Auth also refuses an admin who removes an owner, and the removal of the last owner.
 */
export async function removeMember(memberId: string) {
  return inActiveOrganization('/organization/remove-member', (organizationId) =>
    createAuthApi().organization.removeMember({ memberIdOrEmail: memberId, organizationId }),
  )
}
