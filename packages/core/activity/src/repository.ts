import type { Database } from '@tc96/database'
import { activityEvents, records, users } from '@tc96/database/schemas'
import type { RecordRef, Scope } from '@tc96/records'
import { ACTIVITY_SUBJECT_TYPES } from '@tc96/records/contract/query'
import { and, desc, eq, inArray } from 'drizzle-orm'
import type { ActivityChange, ActivityEventResponse } from './contract'

// The only package that reads or writes the activity table (ADR-0002 invariants; lint rule in vite.config.ts).
// A subject is a task, an agenda entry or a note. A document is a record too, but never a subject: its events are
// written on its target's trail, so a `documents` row of that id is what rules a ref out, with no type named here.

export type RecordActivityInput = {
  record: RecordRef
  action: string
  changes?: ActivityChange[]
  documentName?: string
}

// The subject of `ref` in the caller's workspace: a `records` row of that type and workspace, whose type is one of the
// registry's subject types. A document, with or without its `documents` row, and any type added later, is out.
const subjectOf = (scope: Scope, ref: RecordRef) =>
  and(
    eq(records.id, ref.id),
    eq(records.type, ref.type),
    inArray(records.type, [...ACTIVITY_SUBJECT_TYPES]),
    eq(records.organizationId, scope.organizationId),
  )

// A guarded insert: the subject is read `for share` in the caller's transaction, so it cannot be deleted before the
// event commits, and the row is written only when it was found. The trail has no FK to its subject, so this is what
// keeps it from naming a record that never was.
export async function recordActivity(tx: Database, scope: Scope, input: RecordActivityInput): Promise<void> {
  const { record, action, changes = [], documentName } = input
  const [subject] = await tx
    .select({ id: records.id })
    .from(records)
    .where(subjectOf(scope, record))
    .for('share', { of: records })
  if (!subject) {
    throw new Error(`activity: ${record.type} ${record.id} is not a record of this workspace that keeps a trail`)
  }
  await tx.insert(activityEvents).values({
    organizationId: scope.organizationId,
    recordType: record.type,
    recordId: record.id,
    actorType: 'user',
    actorUserId: scope.userId,
    action,
    changes,
    documentName: documentName ?? null,
  })
}

// Newest first; two events in the same instant keep the later insert first.
async function eventsOf(db: Database, scope: Scope, ref: RecordRef): Promise<ActivityEventResponse[]> {
  const rows = await db
    .select({
      id: activityEvents.id,
      at: activityEvents.at,
      action: activityEvents.action,
      actorId: users.id,
      actorName: users.name,
      changes: activityEvents.changes,
      documentName: activityEvents.documentName,
    })
    .from(activityEvents)
    .leftJoin(users, eq(users.id, activityEvents.actorUserId))
    .where(
      and(
        eq(activityEvents.organizationId, scope.organizationId),
        eq(activityEvents.recordType, ref.type),
        eq(activityEvents.recordId, ref.id),
      ),
    )
    .orderBy(desc(activityEvents.at), desc(activityEvents.id))
  return rows.map(({ actorId, actorName, changes, ...event }) => ({
    ...event,
    actor: actorId !== null && actorName !== null ? { id: actorId, name: actorName } : null,
    changes: changes as ActivityChange[],
  }))
}

export type ListActivityOptions = { readable: (ids: number[]) => Promise<Set<number>> }

// A record of another workspace, a document ref, one that is not there and one the caller cannot read are all
// `'not-found'` (ADR-0001 §3, AC-13). `readable` is the domain adapter's answer for the record's type.
export async function listActivity(
  db: Database,
  scope: Scope,
  ref: RecordRef,
  { readable }: ListActivityOptions,
): Promise<ActivityEventResponse[] | 'not-found'> {
  const [subject] = await db.select({ id: records.id }).from(records).where(subjectOf(scope, ref))
  if (!subject) return 'not-found'
  if (!(await readable([ref.id])).has(ref.id)) return 'not-found'
  return eventsOf(db, scope, ref)
}

// The trail of a record whose `records` row is gone (a deleted note). A repository read: no route serves it, so the
// workspace is the only check.
export function listActivityOfDeleted(db: Database, scope: Scope, ref: RecordRef): Promise<ActivityEventResponse[]> {
  return eventsOf(db, scope, ref)
}
