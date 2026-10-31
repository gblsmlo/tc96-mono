import { integer, jsonb, pgTable, text, unique } from 'drizzle-orm/pg-core'
import { createInsertSchema, createSelectSchema, createUpdateSchema } from 'drizzle-zod'
import { organizations } from './auth'
import { timestamps } from './columns'
import { recordType } from './records'
import { users } from './users'

// A member's saved view of a collection. `collection` is a record type with no FK, since a collection is a kind of
// record, not a row (ADR-0002 §3). It belongs to the member who saved it (AC-43, AC-65).
export const savedViews = pgTable(
  'saved_views',
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    organizationId: integer()
      .notNull()
      .references(() => organizations.id),
    ownerUserId: integer()
      .notNull()
      .references(() => users.id),
    collection: recordType().notNull(),
    name: text().notNull(),
    // `{ filters, sort, layout }`; the contract's `readConfiguration` reads it back.
    configuration: jsonb().$type<Record<string, unknown>>().notNull(),
    ...timestamps,
  },
  (table) => [
    unique('saved_views_owner_collection_name_unique').on(
      table.organizationId,
      table.ownerUserId,
      table.collection,
      table.name,
    ),
  ],
)

// The table as Zod, with no business rule: @tc96/saved-views narrows these and adds the rules.
export const savedViewSelectSchema = createSelectSchema(savedViews)
export const savedViewInsertSchema = createInsertSchema(savedViews)
export const savedViewUpdateSchema = createUpdateSchema(savedViews)
