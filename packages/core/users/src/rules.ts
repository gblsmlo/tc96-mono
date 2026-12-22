import type { RemoveMemberRefusal, UpdateUserRefusal } from './contract'
import type { Membership } from './gateway'

// The business rules of the users domain, pure: no storage, no clock, no framework. The use-cases run them on the
// memberships they locked, so the rule and the write see the same roles (AUTHZ-01).

/** Whether a membership's role, which Better Auth may write comma-separated (`owner,admin`), includes `role`. */
export const holdsRole = (memberRole: string, role: string) =>
  memberRole.split(',').some((part) => part.trim() === role)

/** Who asks, and the role that marks an owner (the api passes `CREATOR_ROLE` of `@tc96/auth-schemas/access`). */
export type OwnerRule = { actorId: number; ownerRole: string }

const ownerOf = (memberships: readonly Membership[], ownerRole: string) => (userId: number) =>
  memberships.some((row) => row.userId === userId && holdsRole(row.role, ownerRole))

/**
 * Why a member may not be changed, read from the memberships of the actor and the target: `'actor-not-member'` when
 * the actor is no longer a member (removed since its session was checked), `'owner-only'` when the target holds
 * `ownerRole` and the actor does not (only an owner changes an owner). `undefined` when the change may go ahead.
 */
export function updateRefusal(
  memberships: readonly Membership[],
  { targetId, actorId, ownerRole }: OwnerRule & { targetId: number },
): UpdateUserRefusal | undefined {
  const isOwner = ownerOf(memberships, ownerRole)
  if (!memberships.some((row) => row.userId === actorId)) return 'actor-not-member' as const
  if (isOwner(targetId) && !isOwner(actorId)) return 'owner-only' as const
  return undefined
}

/**
 * Why a member may not be removed, read from **every** membership of the organization: `'not-member'` for a user who
 * is not a member; `'actor-not-member'` when the actor is no longer one; `'owner-only'` when the target holds
 * `ownerRole` and the actor does not (Better Auth's rule for its own `remove-member`); `'last-owner'` when the target
 * is the only member holding `ownerRole`. `undefined` when the removal may go ahead.
 */
export function removalRefusal(
  memberships: readonly Membership[],
  { targetId, actorId, ownerRole }: OwnerRule & { targetId: number },
): Exclude<RemoveMemberRefusal, 'self'> | undefined {
  const isOwner = ownerOf(memberships, ownerRole)
  if (!memberships.some((row) => row.userId === targetId)) return 'not-member' as const
  if (!memberships.some((row) => row.userId === actorId)) return 'actor-not-member' as const
  if (isOwner(targetId) && !isOwner(actorId)) return 'owner-only' as const
  const otherOwners = memberships.filter((row) => row.userId !== targetId && holdsRole(row.role, ownerRole))
  if (isOwner(targetId) && otherOwners.length === 0) return 'last-owner' as const
  return undefined
}

export const pageOf = <T>(items: T[], total: number, offset: number) => ({
  items,
  total,
  hasMore: offset + items.length < total,
})
