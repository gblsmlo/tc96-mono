import { foreignKey, index, integer, jsonb, pgTable, text } from 'drizzle-orm/pg-core'
import { createInsertSchema, createSelectSchema, createUpdateSchema } from 'drizzle-zod'
import { organizations } from './auth'
import { timestamps } from './columns'
import { records } from './records'
import { users } from './users'

// A note is a record (ADR-0002). It carries its workspace (ADR-0001 §2). A note is deleted for real: its trail
// stays because activity holds no FK on its subject (ADR-0002 rule 3), so there is no deleted marker.
export const notes = pgTable(
  'notes',
  {
    id: integer().primaryKey(),
    organizationId: integer()
      .notNull()
      .references(() => organizations.id),
    ownerUserId: integer()
      .notNull()
      .references(() => users.id),
    title: text().notNull(),
    // A Plate document; the contract narrows it with the rich text schema.
    body: jsonb().$type<unknown[]>().notNull(),
    ...timestamps,
  },
  (table) => [
    foreignKey({
      name: 'notes_record_fk',
      columns: [table.organizationId, table.id],
      foreignColumns: [records.organizationId, records.id],
    }).onDelete('cascade'),
    index('notes_organization_id_updated_at_idx').on(table.organizationId, table.updatedAt),
  ],
)

// The table as Zod, with no business rule: @tc96/notes narrows these and adds the rules.
export const noteSelectSchema = createSelectSchema(notes)
export const noteInsertSchema = createInsertSchema(notes)
export const noteUpdateSchema = createUpdateSchema(notes)
