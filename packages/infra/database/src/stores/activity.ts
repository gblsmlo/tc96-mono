import type { ActivityGateway, ActivityRecord } from '@tc96/activity'
import { and, desc, eq, sql } from 'drizzle-orm'
import type { Database } from '../clients/postgres'
import { activityEvents, users } from '../schemas'

// The activity store: the SQL behind the `ActivityGateway` port of @tc96/activity (ADR-0011). `activity_events` is a
// tenant table, and this store opens no `withOrganization` of its own: `db` is the caller's handle, so the event
// commits or rolls back with the write it describes. The caller passes a transaction already inside its organization;
// every query filters by `organizationId` too.

const toRow = ({ changes, ...event }: ActivityRecord) => ({ ...event, changes })

/** The activity gateway on `db`, which may be a transaction. Opens nothing. */
export function createActivityStore(db: Database): ActivityGateway {
  return {
    async record(events) {
      if (events.length === 0) return
      await db.insert(activityEvents).values(events.map(toRow))
    },

    async list({ organizationId, entityType, entityId, cursor, limit, actionPrefix }) {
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
            // Compared on (occurred_at, id), so microsecond timestamps never skip an event.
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
    },
  }
}
