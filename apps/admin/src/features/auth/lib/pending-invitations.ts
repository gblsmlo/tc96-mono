import type { Role } from '@tc96/auth-schemas/access'
import type { Invitation } from '@tc96/auth-schemas/organization'

/** The invitations screen of the active organization: the pending invitations, and the role of the person there. */
export type InvitationsView = { invitations: Invitation[]; role: Role | null }
