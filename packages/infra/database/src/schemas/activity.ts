import { sql } from 'drizzle-orm'
import { check, index, integer, jsonb, pgEnum, text, timestamp } from 'drizzle-orm/pg-core'
import { createInsertSchema, createSelectSchema } from 'drizzle-zod'
import { tenantTable } from './tenancy'
import { users } from './users'

export type ActivityChangeRow = {
  field: string
  from?: string | number | boolean | null
  to?: string | number | boolean | null
}

export const activityActorType = pgEnum('activity_actor_type', ['user', 'system'])

export const activityEvents = tenantTable(
  'activity_events',
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    actorType: activityActorType().notNull(),
    actorUserId: integer().references(() => users.id, { onDelete: 'set null' }),
    entityType: text().notNull(),
    // No FK: the trail outlives the record it describes.
    entityId: integer().notNull(),
    action: text().notNull(),
    changes: jsonb()
      .$type<ActivityChangeRow[]>()
      .notNull()
      .default(sql`'[]'::jsonb`),
    occurredAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    // Only `system` is pinned: a deleted user sets a `user` row's actor to null.
    check('activity_events_system_actor_check', sql`${table.actorType} = 'user' or ${table.actorUserId} is null`),
    check('activity_events_entity_type_check', sql`${table.entityType} ~ '^[a-z]+(_[a-z]+)*$'`),
    check('activity_events_action_check', sql`${table.action} ~ '^[a-z_]+\\.[a-z_]+$'`),
    check('activity_events_changes_check', sql`jsonb_typeof(${table.changes}) = 'array'`),
    index('activity_events_entity_occurred_idx').on(
      table.entityType,
      table.entityId,
      table.occurredAt.desc(),
      table.id.desc(),
    ),
    index('activity_events_actor_user_idx').on(table.actorUserId),
  ],
)

export const activityEventSelectSchema = createSelectSchema(activityEvents)
export const activityEventInsertSchema = createInsertSchema(activityEvents)
