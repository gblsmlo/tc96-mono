import type { Database } from '@tc96/database'
import { activityEvents, users } from '@tc96/database/schemas'
import { and, desc, eq, sql } from 'drizzle-orm'
import {
  type ActivityEntityType,
  type ActivityPage,
  type ListActivityQuery,
  type RecordActivityInput,
  recordActivityInput,
} from './contract'

const toRow = (input: RecordActivityInput) => {
  const { actorUserId, ...event } = recordActivityInput.parse(input)
  return { ...event, actorUserId, actorType: actorUserId === null ? ('system' as const) : ('user' as const) }
}

// `db` may be the caller's transaction: the event commits or rolls back with the write it describes.
export async function recordActivity(db: Database, input: RecordActivityInput) {
  await db.insert(activityEvents).values(toRow(input))
}

/** Several events in one insert, for a write that touches many records at once. */
export async function recordActivities(db: Database, inputs: readonly RecordActivityInput[]) {
  if (inputs.length === 0) return
  await db.insert(activityEvents).values(inputs.map(toRow))
}

// `actionPrefix` keeps only the actions of one entity, when two kinds of record share an entity type.
export type ListActivityInput = ListActivityQuery & {
  organizationId: number
  entityType: ActivityEntityType
  entityId: number
  actionPrefix?: string
}

// No access check: the caller has already read the record. Newest first; the cursor is the last id seen,
// compared on (occurred_at, id) so microsecond timestamps never skip an event.
export async function listActivity(
  db: Database,
  { organizationId, entityType, entityId, cursor, limit, actionPrefix }: ListActivityInput,
): Promise<ActivityPage> {
  const rows = await db
    .select({
      id: activityEvents.id,
      entityType: activityEvents.entityType,
      entityId: activityEvents.entityId,
      action: activityEvents.action,
      actorType: activityEvents.actorType,
      occurredAt: activityEvents.occurredAt,
      changes: activityEvents.changes,
      actorId: users.id,
      actorName: users.name,
    })
    .from(activityEvents)
    .leftJoin(users, eq(users.id, activityEvents.actorUserId))
    .where(
      and(
        eq(activityEvents.organizationId, organizationId),
        eq(activityEvents.entityType, entityType),
        eq(activityEvents.entityId, entityId),
        actionPrefix === undefined ? undefined : sql`starts_with(${activityEvents.action}, ${`${actionPrefix}.`})`,
        cursor === undefined
          ? undefined
          : sql`(${activityEvents.occurredAt}, ${activityEvents.id}) < (select ae.occurred_at, ae.id from activity_events ae where ae.id = ${cursor})`,
      ),
    )
    .orderBy(desc(activityEvents.occurredAt), desc(activityEvents.id))
    .limit(limit + 1)

  const items = rows.slice(0, limit).map(({ actorId, actorName, ...event }) => ({
    ...event,
    actor: actorId === null || actorName === null ? null : { id: actorId, name: actorName },
  }))
  const last = items.at(-1)
  return { items, nextCursor: rows.length > limit && last ? last.id : null }
}
