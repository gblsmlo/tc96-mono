import type { Database } from '@tc96/database'
import { members, organizations, sessions, users } from '@tc96/database/schemas'
import type { Scope } from '@tc96/records/contract'
import { and, asc, count, eq, isNull, sql } from 'drizzle-orm'
import {
  canManageMember,
  canManageWorkspace,
  type MemberResponse,
  type MemberRole,
  type WorkspaceResponse,
} from './contract'

// Every function takes `(db, scope?, input)` and answers an expected outcome as a value, never a throw. The
// scope comes from the session; every statement is filtered by `scope.organizationId`, so another
// workspace's row is 'not-found'. Writes that read before they decide run in one transaction that first
// locks the workspace row, so two requests cannot both pass the same check. Better Auth's own
// organization endpoints are never called here (`leaveOrganization` included).

const workspaceColumns = { id: organizations.id, name: organizations.name, slug: organizations.slug }
const memberColumns = {
  id: members.id,
  role: members.role,
  archivedAt: members.archivedAt,
  user: { id: users.id, name: users.name, email: users.email },
}

// One advisory-lock class for "this user creates a workspace"; the user id is the key.
const CREATE_LOCK_CLASS = 7001

export type NewWorkspace = { userId: number; name: string; slug: string }

// One workspace per account (AC-10): an advisory lock on the user serialises two creates of the same user,
// the unique slug settles two users racing for one slug. The creator is the owner and their sessions adopt it.
export async function createWorkspace(
  db: Database,
  { userId, name, slug }: NewWorkspace,
): Promise<WorkspaceResponse | 'slug-taken' | 'already-has-workspace'> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(${CREATE_LOCK_CLASS}::int, ${userId}::int)`)
    const [existing] = await tx.select({ id: members.id }).from(members).where(eq(members.userId, userId)).limit(1)
    if (existing) return 'already-has-workspace' as const

    const [workspace] = await tx
      .insert(organizations)
      .values({ name, slug })
      .onConflictDoNothing({ target: organizations.slug })
      .returning(workspaceColumns)
    if (!workspace) return 'slug-taken' as const

    await tx.insert(members).values({ organizationId: workspace.id, userId, role: 'owner' })
    await tx.update(sessions).set({ activeOrganizationId: workspace.id }).where(eq(sessions.userId, userId))
    return workspace
  })
}

type Tx = Parameters<Parameters<Database['transaction']>[0]>[0]

// Locks the workspace row for the rest of the transaction and reads the scope's user's role under that lock, so
// every decision uses the role as it is now, never one read before the transaction. `null` means the user is not
// an active member of the workspace: 'not-found'.
async function lockWorkspace(tx: Tx, scope: Scope): Promise<MemberRole | null> {
  const locked = await tx
    .select({ id: organizations.id })
    .from(organizations)
    .where(eq(organizations.id, scope.organizationId))
    .for('update')
  if (locked.length === 0) return null
  const [actor] = await tx
    .select({ role: members.role })
    .from(members)
    .where(
      and(
        eq(members.organizationId, scope.organizationId),
        eq(members.userId, scope.userId),
        isNull(members.archivedAt),
      ),
    )
  return actor?.role ?? null
}

export async function renameWorkspace(
  db: Database,
  scope: Scope,
  { name }: { name: string },
): Promise<WorkspaceResponse | 'not-found' | 'forbidden'> {
  return db.transaction(async (tx) => {
    const actorRole = await lockWorkspace(tx, scope)
    if (actorRole === null) return 'not-found' as const
    if (!canManageWorkspace(actorRole)) return 'forbidden' as const
    // The slug is never in the SET: it is fixed at creation (AC-15).
    const [workspace] = await tx
      .update(organizations)
      .set({ name })
      .where(eq(organizations.id, scope.organizationId))
      .returning(workspaceColumns)
    return workspace ?? ('not-found' as const)
  })
}

// Archived members included (AC-17): the screen shows them, dimmed.
export async function listMembers(db: Database, scope: Scope): Promise<MemberResponse[]> {
  return db
    .select(memberColumns)
    .from(members)
    .innerJoin(users, eq(users.id, members.userId))
    .where(eq(members.organizationId, scope.organizationId))
    .orderBy(asc(members.id))
}

export type MemberOutcome = MemberResponse | 'not-found' | 'forbidden' | 'last-owner'
// The actor's role is not an input: it is read under the workspace lock.
export type MemberAction = { memberId: number }

type Change = { kind: 'archive' } | { kind: 'unarchive' } | { kind: 'role'; role: MemberRole }

async function changeMember(
  db: Database,
  scope: Scope,
  { memberId }: MemberAction,
  change: Change,
): Promise<MemberOutcome> {
  return db.transaction(async (tx) => {
    const actorRole = await lockWorkspace(tx, scope)
    if (actorRole === null) return 'not-found' as const
    const inWorkspace = and(eq(members.id, memberId), eq(members.organizationId, scope.organizationId))
    const [target] = await tx
      .select({ role: members.role, archivedAt: members.archivedAt })
      .from(members)
      .where(inWorkspace)
    if (!target) return 'not-found' as const

    const nextRole = change.kind === 'role' ? change.role : undefined
    if (!canManageMember(actorRole, target.role, nextRole)) return 'forbidden' as const

    // An active owner who stops being one must leave another active owner (AC-20); archived owners do not count.
    const stopsBeingOwner = change.kind === 'archive' || (change.kind === 'role' && change.role !== 'owner')
    if (stopsBeingOwner && target.role === 'owner' && target.archivedAt === null) {
      const [owners] = await tx
        .select({ total: count() })
        .from(members)
        .where(
          and(eq(members.organizationId, scope.organizationId), eq(members.role, 'owner'), isNull(members.archivedAt)),
        )
      if ((owners?.total ?? 0) <= 1) return 'last-owner' as const
    }

    const set =
      change.kind === 'archive'
        ? { archivedAt: sql`coalesce(${members.archivedAt}, now())` } // a repeat keeps the first instant (AC-17)
        : change.kind === 'unarchive'
          ? { archivedAt: null }
          : { role: change.role }
    await tx.update(members).set(set).where(inWorkspace)

    const [member] = await tx
      .select(memberColumns)
      .from(members)
      .innerJoin(users, eq(users.id, members.userId))
      .where(inWorkspace)
    return member ?? ('not-found' as const)
  })
}

export const archiveMember = (db: Database, scope: Scope, input: MemberAction) =>
  changeMember(db, scope, input, { kind: 'archive' })

export const unarchiveMember = (db: Database, scope: Scope, input: MemberAction) =>
  changeMember(db, scope, input, { kind: 'unarchive' })

export const updateMemberRole = (db: Database, scope: Scope, input: MemberAction & { role: MemberRole }) =>
  changeMember(db, scope, input, { kind: 'role', role: input.role })
