import type { Database } from '@tc96/database'
import { members, organizations, sessions } from '@tc96/database/schemas'
import { and, asc, eq, exists, isNull } from 'drizzle-orm'
import type { WorkspaceAccess } from './contract'

// The access decision (ADR-0001 §4). A repository answers it as a value: the api turns it into a status.

export type AccessInput = { userId: number; activeOrganizationId: number | null }

// `adopt` names the organization the caller must write into the session: set only when the session had no
// active workspace and the decision found one (`adoptWorkspace` writes it).
export type ResolvedAccess = WorkspaceAccess & { adopt?: number }

export async function resolveWorkspaceAccess(
  db: Database,
  { userId, activeOrganizationId }: AccessInput,
): Promise<ResolvedAccess> {
  const rows = await db
    .select({
      role: members.role,
      archivedAt: members.archivedAt,
      workspace: { id: organizations.id, name: organizations.name, slug: organizations.slug },
    })
    .from(members)
    .innerJoin(organizations, eq(organizations.id, members.organizationId))
    .where(eq(members.userId, userId))
    .orderBy(asc(members.id))
  if (rows.length === 0) return { status: 'first_access' }
  const active = rows.filter((row) => row.archivedAt === null)
  if (active.length === 0) return { status: 'archived' }

  const current = active.find((row) => row.workspace.id === activeOrganizationId)
  if (current) return { status: 'ready', workspace: current.workspace, role: current.role }

  const [only] = active
  if (only && active.length === 1) {
    const ready = { status: 'ready', workspace: only.workspace, role: only.role } as const
    return activeOrganizationId === null ? { ...ready, adopt: only.workspace.id } : ready
  }
  return { status: 'unresolved' }
}

// Writes the active workspace into a session, only when the session's user is an active member of it. Better
// Auth answers session ids as strings.
export async function adoptWorkspace(
  db: Database,
  { sessionId, organizationId }: { sessionId: string; organizationId: number },
): Promise<void> {
  const id = Number(sessionId)
  if (!Number.isInteger(id)) return
  await db
    .update(sessions)
    .set({ activeOrganizationId: organizationId })
    .where(
      and(
        eq(sessions.id, id),
        exists(
          db
            .select({ id: members.id })
            .from(members)
            .where(
              and(
                eq(members.userId, sessions.userId),
                eq(members.organizationId, organizationId),
                isNull(members.archivedAt),
              ),
            ),
        ),
      ),
    )
}
