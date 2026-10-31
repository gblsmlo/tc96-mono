import { diffChanges, recordActivity } from '@tc96/activity'
import type { Database } from '@tc96/database'
import { agendaEntries, recordTags } from '@tc96/database/schemas'
import { createRecord, type RecordAdapter, type Scope } from '@tc96/records'
import { and, asc, eq, exists, getTableColumns, gte, inArray, lte } from 'drizzle-orm'
import type { AgendaResponse, CreateAgendaBody, ListAgendaQuery, UpdateAgendaBody } from './contract'

// Agenda repositories (AC-60): every active member reads every entry of the workspace; only the organizer changes
// or cancels one. An entry is cancelled, never deleted (AC-30). Every statement carries the scope's workspace
// (ADR-0001 §3), and a known failure is a string value, never a throw.

// What leaves: every column but the workspace key, the same list `agendaResponse` keeps.
const { organizationId: _workspaceKey, ...columns } = getTableColumns(agendaEntries)

const inWorkspace = (scope: Scope, id: number) =>
  and(eq(agendaEntries.id, id), eq(agendaEntries.organizationId, scope.organizationId))

// The fields whose change the trail lists.
const TRAIL_FIELDS = ['title', 'startsAt', 'endsAt', 'isAllDay', 'description', 'location'] as const

export async function createAgendaEntry(db: Database, scope: Scope, body: CreateAgendaBody): Promise<AgendaResponse> {
  return db.transaction(async (tx) => {
    const id = await createRecord(tx, scope, 'agenda_entry')
    const [row] = await tx
      .insert(agendaEntries)
      .values({ ...body, id, organizationId: scope.organizationId, organizerUserId: scope.userId })
      .returning(columns)
    if (!row) throw new Error('agenda: the insert returned no row')
    await recordActivity(tx, scope, { record: { type: 'agenda_entry', id }, action: 'created' })
    return row
  })
}

// A cancelled entry still opens.
export async function getAgendaEntry(db: Database, scope: Scope, id: number): Promise<AgendaResponse | 'not-found'> {
  const [row] = await db.select(columns).from(agendaEntries).where(inWorkspace(scope, id))
  return row ?? 'not-found'
}

// The entries that overlap the window, cancelled ones included (the admin shows them struck). The window bounds the
// result. `tag` keeps the entries carrying that tag.
export async function listAgenda(
  db: Database,
  scope: Scope,
  query: ListAgendaQuery,
): Promise<{ items: AgendaResponse[] }> {
  const items = await db
    .select(columns)
    .from(agendaEntries)
    .where(
      and(
        eq(agendaEntries.organizationId, scope.organizationId),
        lte(agendaEntries.startsAt, query.to),
        gte(agendaEntries.endsAt, query.from),
        query.tag === undefined
          ? undefined
          : exists(
              db
                .select({ one: recordTags.recordId })
                .from(recordTags)
                .where(
                  and(
                    eq(recordTags.recordId, agendaEntries.id),
                    eq(recordTags.tagId, query.tag),
                    eq(recordTags.organizationId, scope.organizationId),
                  ),
                ),
            ),
      ),
    )
    .orderBy(asc(agendaEntries.startsAt), asc(agendaEntries.id))
  return { items }
}

// The row locked for the rest of the transaction, so two writers of one entry take turns.
async function lockEntry(tx: Database, scope: Scope, id: number) {
  const [row] = await tx
    .select(columns)
    .from(agendaEntries)
    .where(inWorkspace(scope, id))
    .for('update', { of: agendaEntries })
  return row
}

export async function updateAgendaEntry(
  db: Database,
  scope: Scope,
  id: number,
  patch: UpdateAgendaBody,
): Promise<AgendaResponse | 'not-found' | 'forbidden' | 'invalid-interval'> {
  return db.transaction(async (tx) => {
    const before = await lockEntry(tx, scope, id)
    if (!before) return 'not-found'
    if (before.organizerUserId !== scope.userId) return 'forbidden'

    // `undefined` leaves a column, `null` clears it (DRZ-QUERY-05).
    const values = Object.fromEntries(Object.entries(patch).filter(([, value]) => value !== undefined)) as typeof patch
    const startsAt = values.startsAt ?? before.startsAt
    const endsAt = values.endsAt ?? before.endsAt
    if (endsAt < startsAt) return 'invalid-interval'
    if (Object.keys(values).length === 0) return before

    const [after] = await tx.update(agendaEntries).set(values).where(inWorkspace(scope, id)).returning(columns)
    if (!after) return 'not-found'
    const changes = diffChanges(before, after, TRAIL_FIELDS)
    if (changes.length > 0) {
      await recordActivity(tx, scope, { record: { type: 'agenda_entry', id }, action: 'updated', changes })
    }
    return after
  })
}

// A repeat cancel keeps the first instant and records nothing (AC-30).
export async function cancelAgendaEntry(
  db: Database,
  scope: Scope,
  id: number,
): Promise<AgendaResponse | 'not-found' | 'forbidden'> {
  return db.transaction(async (tx) => {
    const before = await lockEntry(tx, scope, id)
    if (!before) return 'not-found'
    if (before.organizerUserId !== scope.userId) return 'forbidden'
    if (before.cancelledAt) return before

    const [after] = await tx
      .update(agendaEntries)
      .set({ cancelledAt: new Date() })
      .where(inWorkspace(scope, id))
      .returning(columns)
    if (!after) return 'not-found'
    await recordActivity(tx, scope, { record: { type: 'agenda_entry', id }, action: 'cancelled' })
    return after
  })
}

// What the cross-cutting packages ask: every member reads every entry of the workspace, so `readable` is "exists".
export const agendaAdapter: RecordAdapter = {
  async titles(db, scope, ids) {
    if (ids.length === 0) return new Map()
    const rows = await db
      .select({ id: agendaEntries.id, title: agendaEntries.title })
      .from(agendaEntries)
      .where(and(inArray(agendaEntries.id, ids), eq(agendaEntries.organizationId, scope.organizationId)))
    return new Map(rows.map((row) => [row.id, row.title]))
  },
  async readable(db, scope, ids) {
    if (ids.length === 0) return new Set()
    const rows = await db
      .select({ id: agendaEntries.id })
      .from(agendaEntries)
      .where(and(inArray(agendaEntries.id, ids), eq(agendaEntries.organizationId, scope.organizationId)))
    return new Set(rows.map((row) => row.id))
  },
}
