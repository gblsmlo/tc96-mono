import type { Role } from '@tc96/auth-schemas/access'

/** A member of the active organization, as Better Auth lists it: the membership id, the person and the role. */
export type Member = { id: string; name: string; email: string; role: string }

/**
 * The members screen of the active organization: its members, oldest first, and who is looking (their membership id
 * and role), so the screen offers to change a role or remove only to a role that may, and never on their own row.
 */
export type MembersView = { members: Member[]; self: { id: string; role: Role | null } | null }
