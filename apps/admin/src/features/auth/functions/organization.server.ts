import { type Role, roleSchema } from '@tc96/auth-schemas/access'
import { organizationSlug, pendingInvitations } from '@tc96/auth-schemas/organization'
import { type AuthApiAnswer, createAuthApi, type Forbidden } from '../../core'
import type { Member, MembersView } from '../lib/organization-members'
import type { OrganizationState, OrganizationSummary } from '../lib/organization-state'
import type { OrganizationWrite } from '../lib/organization-write'
import type { InvitationsView } from '../lib/pending-invitations'

type StoredId = string | number

type StoredOrganization = { id: StoredId; name: string; slug: string }

type StoredMember = { id: StoredId; role: string; createdAt: string; user: { name: string; email: string } }

type StoredInvitation = { id: StoredId; email: string; role: string; status: string; expiresAt: string }

const failure = (path: string, answer: AuthApiAnswer<unknown>) =>
  new Error(`${path} answered ${answer.status}${answer.ok ? '' : ` ${answer.code ?? ''}`}`.trim())

const summaryOf = ({ id, name, slug }: StoredOrganization): OrganizationSummary => ({ id: String(id), name, slug })

/**
 * The organizations of the signed-in person (Better Auth's `GET /organization/list`) and the active one of the session
 * (`GET /get-session`; the id comes back as a number, see `createAuth`). Any refusal throws, for the route's error
 * page: the guard reads this only after the session was found.
 */
export async function readOrganizations(): Promise<OrganizationState> {
  const api = createAuthApi()
  const [list, session] = await Promise.all([
    api.get<StoredOrganization[]>('/organization/list'),
    api.get<{ session: { activeOrganizationId?: StoredId | null } } | null>('/get-session'),
  ])
  if (!list.ok) throw failure('GET /organization/list', list)
  if (!session.ok) throw failure('GET /get-session', session)
  const active = session.data?.session.activeOrganizationId
  return { organizations: list.data.map(summaryOf), activeOrganizationId: active ? String(active) : null }
}

/**
 * Creates an organization named `name` (Better Auth's `POST /organization/create`): the person becomes its owner
 * (`creatorRole`) and the organization the active one of the session. Answers the organization, or `'refused'` with
 * Better Auth's code when it refused (a person not allowed to create one, a slug taken).
 */
export async function createOrganization(name: string, suffix = crypto.randomUUID().slice(0, 8)) {
  const answer = await createAuthApi().post<StoredOrganization>('/organization/create', {
    name,
    slug: organizationSlug(name, suffix),
  })
  if (answer.ok) return summaryOf(answer.data)
  if (answer.status >= 500) throw failure('POST /organization/create', answer)
  return { refused: true as const, code: answer.code }
}

/**
 * Makes `organizationId` the active organization of the session (`POST /organization/set-active`). Better Auth
 * refuses an organization the person is not a member of (403): that answers `'refused'`, and the session keeps the
 * one it had.
 */
export async function setActiveOrganization(organizationId: string) {
  const answer = await createAuthApi().post<StoredOrganization>('/organization/set-active', { organizationId })
  if (answer.ok) return summaryOf(answer.data)
  if (answer.status >= 500) throw failure('POST /organization/set-active', answer)
  return 'refused' as const
}

const forbidden = (reason: Forbidden['reason']): Forbidden => ({ forbidden: true, reason })

/**
 * The pending invitations of the active organization (`GET /organization/list-invitations`) and the person's role in
 * it (`GET /organization/get-active-member`), so the screen offers to invite and to cancel only to a role that may.
 * Without an active organization it answers `Forbidden` (`no-organization`), and a person who is not a member of it
 * `missing-permission`; any other failure throws.
 */
export async function listInvitations(now = new Date()): Promise<InvitationsView | Forbidden> {
  const api = createAuthApi()
  const [list, member] = await Promise.all([
    api.get<StoredInvitation[]>('/organization/list-invitations'),
    api.get<{ role: string }>('/organization/get-active-member'),
  ])
  if (!list.ok && list.status === 400) return forbidden('no-organization')
  if (!list.ok && list.status === 403) return forbidden('missing-permission')
  if (!list.ok) throw failure('GET /organization/list-invitations', list)
  const invitations = list.data.map((invitation) => ({ ...invitation, id: String(invitation.id) }))
  return { invitations: pendingInvitations(invitations, now), role: roleOf(member) }
}

const roleOf = (answer: AuthApiAnswer<{ role: string }>) => {
  const role = answer.ok ? roleSchema.safeParse(answer.data.role) : undefined
  return role?.success ? role.data : null
}

/**
 * The members of the active organization, with their role (`GET /organization/list-members`, which Better Auth reads
 * only for the session's active organization), and the person's own membership (`GET /organization/get-active-member`).
 * Without an active organization it answers `Forbidden` (`no-organization`), and a person who is not a member of it
 * `missing-permission`; any other failure throws.
 */
export async function listMembers(): Promise<MembersView | Forbidden> {
  const api = createAuthApi()
  const [list, self] = await Promise.all([
    api.get<{ members: StoredMember[] }>('/organization/list-members'),
    api.get<{ id: StoredId; role: string }>('/organization/get-active-member'),
  ])
  if (!list.ok && list.status === 400) return forbidden('no-organization')
  if (!list.ok && list.status === 403) return forbidden('missing-permission')
  if (!list.ok) throw failure('GET /organization/list-members', list)
  const members: Member[] = [...list.data.members]
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
    .map(({ id, role, user }) => ({ id: String(id), role, name: user.name, email: user.email }))
  return { members, self: self.ok ? { id: String(self.data.id), role: roleOf(self) } : null }
}

const writeOf = (path: string, answer: AuthApiAnswer<unknown>): OrganizationWrite => {
  if (answer.ok) return { ok: true }
  if (answer.status >= 500) throw failure(path, answer)
  return { ok: false, forbidden: answer.status === 403, ...(answer.code && { code: answer.code }) }
}

/**
 * Invites `email` to the active organization with `role` (`POST /organization/invite-member`): Better Auth hands the
 * invitation to the api's sender, which links to the web's accept page. Only a role with `invitation:create` may
 * (`ROLE_GRANTS`), and Better Auth refuses an email already invited or already a member.
 */
export async function inviteMember(input: { email: string; role: Role }) {
  return writeOf('POST /organization/invite-member', await createAuthApi().post('/organization/invite-member', input))
}

/** Cancels a pending invitation of the active organization (`POST /organization/cancel-invitation`): `invitation:cancel`. */
export async function cancelInvitation(invitationId: string) {
  return writeOf(
    'POST /organization/cancel-invitation',
    await createAuthApi().post('/organization/cancel-invitation', { invitationId }),
  )
}

// Better Auth's update-member-role and remove-member compare the member's organization (a string) with the session's
// active one (a number, see `createAuth`) by `===`, and refuse every call that leaves `organizationId` out: the write
// names the active organization itself, as a string.
const inActiveOrganization = async (path: string, body: Record<string, unknown>) => {
  const api = createAuthApi()
  const active = await api.get<{ organizationId: StoredId }>('/organization/get-active-member')
  if (!active.ok) return writeOf(`GET /organization/get-active-member`, active)
  return writeOf(`POST ${path}`, await api.post(path, { ...body, organizationId: String(active.data.organizationId) }))
}

/**
 * Gives a member of the active organization another role (`POST /organization/update-member-role`): `member:update`
 * (`ROLE_GRANTS`). Better Auth also refuses an admin who changes an owner or makes someone owner.
 */
export async function updateMemberRole(input: { memberId: string; role: Role }) {
  return inActiveOrganization('/organization/update-member-role', input)
}

/**
 * Removes a member from the active organization (`POST /organization/remove-member`): `member:delete`
 * (`ROLE_GRANTS`). Better Auth also refuses an admin who removes an owner, and the removal of the last owner.
 */
export async function removeMember(memberId: string) {
  return inActiveOrganization('/organization/remove-member', { memberIdOrEmail: memberId })
}
