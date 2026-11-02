import { sql } from 'drizzle-orm'
import { bigint, check, foreignKey, index, integer, pgEnum, pgTable, text, timestamp } from 'drizzle-orm/pg-core'
import { createInsertSchema, createSelectSchema, createUpdateSchema } from 'drizzle-zod'
import { organizations } from './auth'
import { timestamps } from './columns'
import { records } from './records'
import { users } from './users'

export const documentKind = pgEnum('document_kind', ['file', 'link'])
export const documentStatus = pgEnum('document_status', ['pending', 'available'])

// A document is a record (ADR-0002) attached to another record of the same workspace. Its target is a composite FK
// to `records`, never one column per target (ADR-0002 §3). A file is `pending` from the reserve until the
// confirm; a link is `available` on creation (AC-33, AC-35).
export const documents = pgTable(
  'documents',
  {
    id: integer().primaryKey(),
    organizationId: integer()
      .notNull()
      .references(() => organizations.id),
    targetRecordId: integer().notNull(),
    kind: documentKind().notNull(),
    status: documentStatus().notNull(),
    name: text().notNull(),
    url: text(),
    // Declared at the reserve, replaced by the stored size at the confirm. Up to 5 GiB, past an int4.
    sizeBytes: bigint({ mode: 'number' }),
    contentType: text(),
    createdByUserId: integer()
      .notNull()
      .references(() => users.id),
    confirmedAt: timestamp({ withTimezone: true }),
    // Set under the workspace lock when the api's sweep takes a `pending` file for removal, before it calls the bucket:
    // a confirm refuses a marked row, so the sweep never holds a lock across the call and a confirm never wins after it.
    sweepStartedAt: timestamp({ withTimezone: true }),
    ...timestamps,
  },
  (table) => [
    foreignKey({
      name: 'documents_record_fk',
      columns: [table.organizationId, table.id],
      foreignColumns: [records.organizationId, records.id],
    }).onDelete('cascade'),
    foreignKey({
      name: 'documents_target_record_fk',
      columns: [table.organizationId, table.targetRecordId],
      foreignColumns: [records.organizationId, records.id],
    }).onDelete('cascade'),
    index('documents_organization_id_target_record_id_idx').on(table.organizationId, table.targetRecordId),
    // `available` if and only if `confirmedAt` is set (AC-33).
    check(
      'documents_available_iff_confirmed',
      sql`(${table.status} = 'available') = (${table.confirmedAt} is not null)`,
    ),
  ],
)

// The table as Zod, with no business rule: @tc96/documents narrows these and adds the rules.
export const documentSelectSchema = createSelectSchema(documents)
export const documentInsertSchema = createInsertSchema(documents)
export const documentUpdateSchema = createUpdateSchema(documents)
