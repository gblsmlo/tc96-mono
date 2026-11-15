import type { Database } from '@tc96/database'
import { members, users } from '@tc96/database/schemas'
import { and, asc, eq, exists, getTableColumns, sql } from 'drizzle-orm'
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

export type UpdateUserInput = OrganizationScope & { id: number; patch: UpdateUserBody }

/**
 * Changes a member's identity. The row is shared by every organization the user belongs to, so the change shows in
 * all of them (AUTHZ-01, gap L3b). `undefined` for a user who is not a member.
 */
export async function updateUser(db: Database, { id, organizationId, patch }: UpdateUserInput) {
  try {
    const [user] = await db
      .update(users)
      .set(patch)
      .where(and(eq(users.id, id), isMemberOf(db, organizationId)))
      .returning(publicUserColumns)
    return user
  } catch (error) {
    if (patch.email && isUniqueViolation(error)) return 'email-taken' as const
    throw error
  }
}

export type RemoveMemberInput = OrganizationScope & { userId: number; ownerRole: string }

/** Whether a membership's role, which Better Auth may write comma-separated (`owner,admin`), includes `role`. */
const holds = (memberRole: string, role: string) => memberRole.split(',').some((part) => part.trim() === role)

/**
 * Removes the user from the organization: its `members` row only. The user, its accounts, its sessions and its other
 * memberships stay. `'not-member'` for a user who is not a member; `'last-owner'` when it is the only member holding
 * `ownerRole` (the api passes `CREATOR_ROLE`), so an organization never loses its last owner.
 *
 * `db` must be a transaction: the organization's membership rows are locked (`for update`) before the count, so two
 * concurrent removals of its last two owners cannot both pass.
 */
export async function removeMember(db: Database, { userId, organizationId, ownerRole }: RemoveMemberInput) {
  const rows = await db
    .select({ userId: members.userId, role: members.role })
    .from(members)
    .where(eq(members.organizationId, organizationId))
    .for('update')
  const target = rows.filter((row) => row.userId === userId)
  if (target.length === 0) return 'not-member' as const
  const isOwner = target.some((row) => holds(row.role, ownerRole))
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
