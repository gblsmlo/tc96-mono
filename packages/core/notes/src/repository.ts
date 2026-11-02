import { diffChanges, recordActivity } from '@tc96/activity'
import type { Database } from '@tc96/database'
import { notes } from '@tc96/database/schemas'
import { createRecord, deleteRecord, type RecordAdapter, type Scope } from '@tc96/records'
import { and, desc, eq, getTableColumns, inArray } from 'drizzle-orm'
import type { CreateNoteBody, ListNotesQuery, NoteResponse, UpdateNoteBody } from './contract'

// Notes repositories (AC-60, AC-31): every active member reads every note of the workspace; only the author changes
// one, and only the author deletes it (AC-62). Every statement carries the scope's workspace (ADR-0001 §3), and a
// known failure is a string value, never a throw.

// What leaves: every column but the workspace key. The body is jsonb, typed `unknown[]` by the table and narrowed to
// rich text by the contract; it round-trips unchanged.
const { organizationId: _workspaceKey, ...columns } = getTableColumns(notes)
type Row = Omit<typeof notes.$inferSelect, 'organizationId'>
const toResponse = (row: Row) => row as NoteResponse

const inWorkspace = (scope: Scope, id: number) => and(eq(notes.id, id), eq(notes.organizationId, scope.organizationId))

const TRAIL_FIELDS = ['title', 'body'] as const

export async function createNote(db: Database, scope: Scope, body: CreateNoteBody): Promise<NoteResponse> {
  return db.transaction(async (tx) => {
    const id = await createRecord(tx, scope, 'note')
    const [row] = await tx
      .insert(notes)
      .values({ ...body, id, organizationId: scope.organizationId, ownerUserId: scope.userId })
      .returning(columns)
    if (!row) throw new Error('notes: the insert returned no row')
    await recordActivity(tx, scope, { record: { type: 'note', id }, action: 'created' })
    return toResponse(row)
  })
}

export async function getNote(db: Database, scope: Scope, id: number): Promise<NoteResponse | 'not-found'> {
  const [row] = await db.select(columns).from(notes).where(inWorkspace(scope, id))
  return row ? toResponse(row) : 'not-found'
}

// Most recently changed first; the id breaks a tie, so a page never repeats a row.
export async function listNotes(db: Database, scope: Scope, query: ListNotesQuery): Promise<{ items: NoteResponse[] }> {
  const rows = await db
    .select(columns)
    .from(notes)
    .where(eq(notes.organizationId, scope.organizationId))
    .orderBy(desc(notes.updatedAt), desc(notes.id))
    .limit(query.limit)
    .offset(query.offset)
  return { items: rows.map(toResponse) }
}

export async function updateNote(
  db: Database,
  scope: Scope,
  id: number,
  patch: UpdateNoteBody,
): Promise<NoteResponse | 'not-found' | 'forbidden'> {
  return db.transaction(async (tx) => {
    const [before] = await tx.select(columns).from(notes).where(inWorkspace(scope, id)).for('update', { of: notes })
    if (!before) return 'not-found'
    if (before.ownerUserId !== scope.userId) return 'forbidden'

    // `undefined` leaves a column (DRZ-QUERY-05); an empty patch would make `set()` throw.
    const values = Object.fromEntries(Object.entries(patch).filter(([, value]) => value !== undefined)) as typeof patch
    if (Object.keys(values).length === 0) return toResponse(before)

    const [after] = await tx.update(notes).set(values).where(inWorkspace(scope, id)).returning(columns)
    if (!after) return 'not-found'
    const changes = diffChanges(before, after, TRAIL_FIELDS)
    if (changes.length > 0) {
      await recordActivity(tx, scope, { record: { type: 'note', id }, action: 'updated', changes })
    }
    return toResponse(after)
  })
}

// Only the author deletes (AC-60, AC-62). One transaction: the `deleted` event goes first, while the note's `records`
// row still exists for the guarded insert, then the note goes through `deleteRecord`, so tag applications and links
// follow by their foreign keys. The trail has no FK on its subject and stays (ADR-0002 rule 3 exception, rule 6). A
// note carries no documents, so no stored object is involved.
export async function deleteNote(db: Database, scope: Scope, id: number): Promise<true | 'not-found' | 'forbidden'> {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .select({ ownerUserId: notes.ownerUserId })
      .from(notes)
      .where(inWorkspace(scope, id))
      .for('update', { of: notes })
    if (!row) return 'not-found'
    if (row.ownerUserId !== scope.userId) return 'forbidden'
    await recordActivity(tx, scope, { record: { type: 'note', id }, action: 'deleted' })
    return deleteRecord(tx, scope, { type: 'note', id })
  })
}

// Every member reads every note of the workspace, so `readable` is "exists".
export const noteAdapter: RecordAdapter = {
  async titles(db, scope, ids) {
    if (ids.length === 0) return new Map()
    const rows = await db
      .select({ id: notes.id, title: notes.title })
      .from(notes)
      .where(and(inArray(notes.id, ids), eq(notes.organizationId, scope.organizationId)))
    return new Map(rows.map((row) => [row.id, row.title]))
  },
  async readable(db, scope, ids) {
    if (ids.length === 0) return new Set()
    const rows = await db
      .select({ id: notes.id })
      .from(notes)
      .where(and(inArray(notes.id, ids), eq(notes.organizationId, scope.organizationId)))
    return new Set(rows.map((row) => row.id))
  },
}
