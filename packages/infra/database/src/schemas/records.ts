import { integer, pgEnum, pgTable, unique } from 'drizzle-orm/pg-core'
import { organizations } from './auth'

// The one list of record types (ADR-0002 §1). Every package reads `recordType.enumValues`; none writes a
// type name as a literal. A fork adds a domain by adding a value here and running `db:generate`.
export const recordType = pgEnum('record_type', ['task', 'agenda_entry', 'note', 'document'])

// The supertype every cross-domain reference points at. `unique(organizationId, id)` lets a link or a
// tag application reference a record of the same workspace by a composite FK (ADR-0002 §4).
export const records = pgTable(
  'records',
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    type: recordType().notNull(),
    organizationId: integer()
      .notNull()
      .references(() => organizations.id),
  },
  (table) => [unique('records_organization_id_id_unique').on(table.organizationId, table.id)],
)
