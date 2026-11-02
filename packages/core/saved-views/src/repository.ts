import type { Database } from '@tc96/database'
import { savedViews } from '@tc96/database/schemas'
import type { RecordType, Scope } from '@tc96/records/contract'
import { isSqlState } from '@tc96/shared'
import { and, asc, eq } from 'drizzle-orm'
import { type CreateSavedViewBody, type RenameSavedViewBody, type SavedViewResponse } from './contract'
import { readConfiguration } from './contract/query'

// Saved views (AC-43, AC-65): a member's own named view of a collection. Every statement carries the workspace and
// the owner (ADR-0001 §3), so another member's view is `'not-found'` and never shown. A known failure is a string
// value, never a throw.

const columns = {
  id: savedViews.id,
  name: savedViews.name,
  collection: savedViews.collection,
  configuration: savedViews.configuration,
}

type Row = { id: number; name: string; collection: RecordType; configuration: unknown }
const toResponse = (row: Row): SavedViewResponse => ({
  ...row,
  configuration: readConfiguration(row.configuration, row.collection),
})

const ownedBy = (scope: Scope) =>
  and(eq(savedViews.organizationId, scope.organizationId), eq(savedViews.ownerUserId, scope.userId))

export async function listSavedViews(db: Database, scope: Scope, collection: RecordType): Promise<SavedViewResponse[]> {
  const rows = await db
    .select(columns)
    .from(savedViews)
    .where(and(ownedBy(scope), eq(savedViews.collection, collection)))
    .orderBy(asc(savedViews.name), asc(savedViews.id))
  return rows.map(toResponse)
}

// The name is unique per member and collection: a collision inserts nothing (DRZ-QUERY-06).
export async function createSavedView(
  db: Database,
  scope: Scope,
  { name, collection, configuration }: CreateSavedViewBody,
): Promise<SavedViewResponse | 'duplicate'> {
  const [row] = await db
    .insert(savedViews)
    .values({ name, collection, configuration, organizationId: scope.organizationId, ownerUserId: scope.userId })
    .onConflictDoNothing()
    .returning(columns)
  return row ? toResponse(row) : 'duplicate'
}

export async function renameSavedView(
  db: Database,
  scope: Scope,
  id: number,
  { name }: RenameSavedViewBody,
): Promise<SavedViewResponse | 'not-found' | 'duplicate'> {
  try {
    const [row] = await db
      .update(savedViews)
      .set({ name })
      .where(and(ownedBy(scope), eq(savedViews.id, id)))
      .returning(columns)
    return row ? toResponse(row) : 'not-found'
  } catch (error) {
    if (isSqlState(error, '23505')) return 'duplicate'
    throw error
  }
}

export async function deleteSavedView(db: Database, scope: Scope, id: number): Promise<true | 'not-found'> {
  const deleted = await db
    .delete(savedViews)
    .where(and(ownedBy(scope), eq(savedViews.id, id)))
    .returning({ id: savedViews.id })
  return deleted.length > 0 ? true : 'not-found'
}
