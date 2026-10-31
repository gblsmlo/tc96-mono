import { sql } from 'drizzle-orm'
import { boolean, check, foreignKey, index, integer, pgTable, text, timestamp } from 'drizzle-orm/pg-core'
import { createInsertSchema, createSelectSchema, createUpdateSchema } from 'drizzle-zod'
import { organizations } from './auth'
import { timestamps } from './columns'
import { records } from './records'
import { users } from './users'

// An agenda entry is a record (ADR-0002): its id is the `records` row's id, and the composite FK keeps both in one
// workspace. An entry is cancelled, never deleted: `cancelledAt` marks it and the row stays (AC-30).
export const agendaEntries = pgTable(
  'agenda_entries',
  {
    id: integer().primaryKey(),
    organizationId: integer()
      .notNull()
      .references(() => organizations.id),
    organizerUserId: integer()
      .notNull()
      .references(() => users.id),
    title: text().notNull(),
    startsAt: timestamp({ withTimezone: true }).notNull(),
    endsAt: timestamp({ withTimezone: true }).notNull(),
    isAllDay: boolean().notNull().default(false),
    description: text(),
    location: text(),
    cancelledAt: timestamp({ withTimezone: true }),
    ...timestamps,
  },
  (table) => [
    foreignKey({
      name: 'agenda_entries_record_fk',
      columns: [table.organizationId, table.id],
      foreignColumns: [records.organizationId, records.id],
    }).onDelete('cascade'),
    index('agenda_entries_organization_id_starts_at_idx').on(table.organizationId, table.startsAt),
    check('agenda_entries_end_not_before_start', sql`${table.endsAt} >= ${table.startsAt}`),
  ],
)

// The table as Zod, with no business rule: @tc96/agenda narrows these and adds the rules.
export const agendaEntrySelectSchema = createSelectSchema(agendaEntries)
export const agendaEntryInsertSchema = createInsertSchema(agendaEntries)
export const agendaEntryUpdateSchema = createUpdateSchema(agendaEntries)
