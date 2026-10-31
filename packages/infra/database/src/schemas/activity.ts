import { index, integer, jsonb, pgEnum, pgTable, text, timestamp } from 'drizzle-orm/pg-core'
import { createInsertSchema, createSelectSchema } from 'drizzle-zod'
import { organizations } from './auth'
import { recordType } from './records'
import { users } from './users'

export const activityActorType = pgEnum('activity_actor_type', ['user', 'system'])

// The append-only trail (ADR-0002's `activity` table). The subject is `record_type` + `record_id` with no FK to
// `records`, so the trail outlives its record (ADR-0002 rule 3 exception, AC-62); the workspace key stays a plain FK.
// A row is never updated, so there is no update schema and no `updatedAt`.
export const activityEvents = pgTable(
  'activity_events',
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    organizationId: integer()
      .notNull()
      .references(() => organizations.id),
    recordType: recordType().notNull(),
    recordId: integer().notNull(),
    actorType: activityActorType().notNull(),
    actorUserId: integer().references(() => users.id),
    action: text().notNull(),
    // A list of `{ field, from, to }`; the contract narrows it.
    changes: jsonb().$type<unknown[]>().notNull().default([]),
    // The name of the document an attach or a remove event is about, kept on the target's trail (AC-38, AC-61).
    documentName: text(),
    at: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('activity_events_subject_idx').on(table.organizationId, table.recordType, table.recordId, table.at),
  ],
)

// The table as Zod, with no business rule: @tc96/activity narrows these.
export const activityEventSelectSchema = createSelectSchema(activityEvents)
export const activityEventInsertSchema = createInsertSchema(activityEvents)
