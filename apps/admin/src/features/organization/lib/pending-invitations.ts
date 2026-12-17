import type { Role } from '@tc96/auth-schemas/access'

/** An invitation of the active organization, as Better Auth lists it. */
export type Invitation = {
  id: string
  email: string
  role: string
  status: string
  expiresAt: string
}

/**
 * The invitations still waiting for an answer: Better Auth lists every invitation of the organization, the accepted,
 * rejected and canceled ones included, and keeps a `pending` one after it expires. Oldest expiry first.
 */
export function pendingInvitations(invitations: readonly Invitation[], now: Date): Invitation[] {
  return invitations
    .filter((invitation) => invitation.status === 'pending' && new Date(invitation.expiresAt) > now)
    .sort((a, b) => new Date(a.expiresAt).getTime() - new Date(b.expiresAt).getTime())
}

/** The invitations screen of the active organization: the pending invitations, and the role of the person there. */
export type InvitationsView = { invitations: Invitation[]; role: Role | null }
