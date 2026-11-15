import type { Database } from '@tc96/database'
import { members, users } from '@tc96/database/schemas'
import { and, asc, eq, exists, getTableColumns, inArray, sql } from 'drizzle-orm'
import { type CreateUserBody, type ListUsersQuery, type UpdateUserBody, userResponse } from './contract'

// Every function takes `(db, input)` and returns an expected outcome as a value (`undefined`,
// `'email-taken'`, `'not-member'`, `'last-owner'`), never as an exception. Queries read only the columns of
// `userResponse`: a caller may hand the result straight to a browser.
//
// `users` is identity across tenants: one row per person, many organizations each. Every function an organization's
// operator reaches takes the `organizationId` of the session and sees only the users who are members of it (a
// correlated `exists` on `members`): a user of another organization is `undefined`, as one that does not exist, so
// its existence never leaks. A function that writes two tables (`createUser`, `removeMember`) expects the caller to
// pass a transaction as `db`: the package never opens one itself.

const tableColumns = getTableColumns(users)
const publicUserColumns = Object.fromEntries(
  Object.keys(userResponse.shape).map((key) => [key, tableColumns[key as keyof typeof tableColumns]]),
) as Pick<typeof tableColumns, keyof typeof userResponse.shape>

/** The active organization of the session, as a number. */
export type OrganizationScope = { organizationId: number }

/** `users.id` is a member of `organizationId`: the filter of every scoped query. */
const isMemberOf = (db: Database, organizationId: number) =>
  exists(
    db
      .select({ one: sql`1` })
      .from(members)
      .where(and(eq(members.userId, users.id), eq(members.organizationId, organizationId))),
  )

export type CreateUserInput = OrganizationScope & { user: CreateUserBody; role: string }

/**
 * Creates the user and makes it a member of the organization with `role` (the api passes `DEFAULT_ROLE` of
 * `@tc96/auth-schemas/access`): two inserts, so `db` must be a transaction. The unique email decides, not a select
 * before the insert: `undefined` when it is taken, by anyone in any organization, and then nothing is written.
 */
export async function createUser(db: Database, { user, organizationId, role }: CreateUserInput) {
  const [created] = await db
    .insert(users)
    .values(user)
    .onConflictDoNothing({ target: users.email })
    .returning(publicUserColumns)
  if (!created) return undefined
  await db.insert(members).values({ userId: created.id, organizationId, role })
  return created
}

export async function listUsers(db: Database, { organizationId, limit, offset }: OrganizationScope & ListUsersQuery) {
  const scoped = isMemberOf(db, organizationId)
  const [items, total] = await Promise.all([
    db.select(publicUserColumns).from(users).where(scoped).orderBy(asc(users.id)).limit(limit).offset(offset),
    db.$count(users, scoped),
  ])
  return { items, total, hasMore: offset + items.length < total }
}

/** One member of the organization, or `undefined` for an unknown id and for a user who is not a member. */
export async function getUserById(db: Database, { id, organizationId }: OrganizationScope & { id: number }) {
  const [user] = await db
    .select(publicUserColumns)
    .from(users)
    .where(and(eq(users.id, id), isMemberOf(db, organizationId)))
  return user
}

/**
 * The signed-in user's own row, with no organization scope: `GET /me` reads the caller itself, who may belong to no
 * organization yet. Never call it with an id that came from a request.
 */
export async function getSessionUser(db: Database, id: number) {
  const [user] = await db.select(publicUserColumns).from(users).where(eq(users.id, id))
  return user
}

export type UpdateUserInput = OrganizationScope & OwnerRule & { id: number; patch: UpdateUserBody }

/** Who asks, and the role that marks an owner (the api passes `CREATOR_ROLE` of `@tc96/auth-schemas/access`). */
export type OwnerRule = { actorId: number; ownerRole: string }

export type RemoveMemberInput = OrganizationScope & OwnerRule & { userId: number }

/** Whether a membership's role, which Better Auth may write comma-separated (`owner,admin`), includes `role`. */
const holds = (memberRole: string, role: string) => memberRole.split(',').some((part) => part.trim() === role)

/**
 * Locks (`for update`, in `id` order, so every caller locks in the same order) and reads the memberships of the
 * organization: all of them, or those of `userIds`.
 */
const lockMemberships = (db: Database, organizationId: number, userIds?: number[]) =>
  db
    .select({ userId: members.userId, role: members.role })
    .from(members)
    .where(
      userIds
        ? and(eq(members.organizationId, organizationId), inArray(members.userId, userIds))
        : eq(members.organizationId, organizationId),
    )
    .orderBy(asc(members.id))
    .for('update')

/**
 * Changes a member's identity. The row is shared by every organization the user belongs to, so the change shows in
 * all of them (AUTHZ-01, gap L3b). `undefined` for a user who is not a member; `'actor-not-member'` when the actor is
 * no longer a member (removed since its session was checked); `'owner-only'` when the target holds `ownerRole` and the
 * actor does not (only an owner changes an owner, as Better Auth's rule for removing one).
 *
 * `db` should be a transaction: the actor's and the target's memberships are locked before the owner rule is checked,
 * so the rule and the change see the same roles, as in `removeMember`. The update runs in a savepoint, so an email
 * already in use answers `'email-taken'` without aborting the caller's transaction.
 */
export async function updateUser(db: Database, { id, organizationId, actorId, ownerRole, patch }: UpdateUserInput) {
  const rows = await lockMemberships(db, organizationId, [actorId, id])
  const isOwner = (userId: number) => rows.some((row) => row.userId === userId && holds(row.role, ownerRole))
  if (!rows.some((row) => row.userId === actorId)) return 'actor-not-member' as const
  if (isOwner(id) && !isOwner(actorId)) return 'owner-only' as const
  try {
    return await db.transaction(async (savepoint) => {
      const [user] = await savepoint
        .update(users)
        .set(patch)
        .where(and(eq(users.id, id), isMemberOf(savepoint, organizationId)))
        .returning(publicUserColumns)
      return user
    })
  } catch (error) {
    if (patch.email && isUniqueViolation(error)) return 'email-taken' as const
    throw error
  }
}

/**
 * Removes the user from the organization: its `members` row only. The user, its accounts, its sessions and its other
 * memberships stay. `'not-member'` for a user who is not a member; `'actor-not-member'` when the actor is no longer a
 * member (removed since its session was checked); `'owner-only'` when the target holds `ownerRole` and the actor does
 * not (Better Auth's rule for its own `remove-member`: only an owner removes an owner); `'last-owner'` when the target
 * is the only member holding `ownerRole`. The api never reaches that last answer (an admin gets `'owner-only'` first,
 * and the api refuses removing oneself): it is kept for direct callers of `removeMember`.
 *
 * `db` must be a transaction: the organization's membership rows are locked (`for update`, in `id` order so two
 * removals lock in the same order) before the count, so two concurrent removals of its last two owners cannot both
 * pass. Better Auth's own `leave`, `remove-member` and `update-member-role` take no such lock (AUTHZ-01).
 */
export async function removeMember(db: Database, { userId, organizationId, actorId, ownerRole }: RemoveMemberInput) {
  const rows = await lockMemberships(db, organizationId)
  const target = rows.filter((row) => row.userId === userId)
  if (target.length === 0) return 'not-member' as const
  if (!rows.some((row) => row.userId === actorId)) return 'actor-not-member' as const
  const isOwner = target.some((row) => holds(row.role, ownerRole))
  const actorIsOwner = rows.some((row) => row.userId === actorId && holds(row.role, ownerRole))
  if (isOwner && !actorIsOwner) return 'owner-only' as const
  const otherOwners = rows.filter((row) => row.userId !== userId && holds(row.role, ownerRole))
  if (isOwner && otherOwners.length === 0) return 'last-owner' as const
  await db.delete(members).where(and(eq(members.userId, userId), eq(members.organizationId, organizationId)))
  return 'removed' as const
}

// An UPDATE has no ON CONFLICT, so the constraint error is caught. Drizzle wraps the driver error in
// `cause`; PGlite and postgres.js put SQLSTATE 23505 in `code`, Bun SQL in `errno`.
function isUniqueViolation(error: unknown): boolean {
  for (let current = error; current instanceof Error; current = current.cause) {
    const { code, errno } = current as { code?: unknown; errno?: unknown }
    if (code === '23505' || errno === '23505') return true
  }
  return false
}
