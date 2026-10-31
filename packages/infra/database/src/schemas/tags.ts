import { sql } from 'drizzle-orm'
import {
  check,
  foreignKey,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uniqueIndex,
} from 'drizzle-orm/pg-core'
import { createInsertSchema, createSelectSchema, createUpdateSchema } from 'drizzle-zod'
import { organizations } from './auth'
import { timestamps } from './columns'
import { records } from './records'

export const tagColor = pgEnum('tag_color', [
  'gray',
  'red',
  'orange',
  'yellow',
  'green',
  'teal',
  'blue',
  'purple',
  'pink',
])

// The workspace's flat tag catalog. `normalizedName` is the trimmed, whitespace-collapsed, case-folded name the
// contract computes; unique per workspace (AC-40). A removed tag is archived, never deleted.
export const tags = pgTable(
  'tags',
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    organizationId: integer()
      .notNull()
      .references(() => organizations.id),
    name: text().notNull(),
    normalizedName: text().notNull(),
    color: tagColor().notNull(),
    archivedAt: timestamp({ withTimezone: true }),
    ...timestamps,
  },
  (table) => [
    unique('tags_organization_id_normalized_name_unique').on(table.organizationId, table.normalizedName),
    // Lets an application reference a tag of the same workspace by a composite FK (ADR-0002 §4).
    unique('tags_organization_id_id_unique').on(table.organizationId, table.id),
  ],
)

// A tag applied to a record. Both ends are of one workspace, by composite FKs.
export const recordTags = pgTable(
  'record_tags',
  {
    organizationId: integer()
      .notNull()
      .references(() => organizations.id),
    recordId: integer().notNull(),
    tagId: integer().notNull(),
  },
  (table) => [
    primaryKey({ name: 'record_tags_pk', columns: [table.recordId, table.tagId] }),
    foreignKey({
      name: 'record_tags_record_fk',
      columns: [table.organizationId, table.recordId],
      foreignColumns: [records.organizationId, records.id],
    }).onDelete('cascade'),
    foreignKey({
      name: 'record_tags_tag_fk',
      columns: [table.organizationId, table.tagId],
      foreignColumns: [tags.organizationId, tags.id],
    }).onDelete('cascade'),
    index('record_tags_tag_id_idx').on(table.tagId),
  ],
)

// A link between two records of one workspace: never to itself, and one row per unordered pair, whichever end is
// `from` (AC-42). The unique index on (least, greatest) is what makes the pair unordered.
export const recordLinks = pgTable(
  'record_links',
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    organizationId: integer()
      .notNull()
      .references(() => organizations.id),
    fromRecordId: integer().notNull(),
    toRecordId: integer().notNull(),
    ...timestamps,
  },
  (table) => [
    foreignKey({
      name: 'record_links_from_fk',
      columns: [table.organizationId, table.fromRecordId],
      foreignColumns: [records.organizationId, records.id],
    }).onDelete('cascade'),
    foreignKey({
      name: 'record_links_to_fk',
      columns: [table.organizationId, table.toRecordId],
      foreignColumns: [records.organizationId, records.id],
    }).onDelete('cascade'),
    check('record_links_from_not_to', sql`${table.fromRecordId} <> ${table.toRecordId}`),
    uniqueIndex('record_links_pair_unique').on(
      table.organizationId,
      sql`least(${table.fromRecordId}, ${table.toRecordId})`,
      sql`greatest(${table.fromRecordId}, ${table.toRecordId})`,
    ),
    index('record_links_to_idx').on(table.organizationId, table.toRecordId),
  ],
)

// The tables as Zod, with no business rule: @tc96/tags and @tc96/links narrow these and add the rules.
export const tagSelectSchema = createSelectSchema(tags)
export const tagInsertSchema = createInsertSchema(tags)
export const tagUpdateSchema = createUpdateSchema(tags)
export const recordLinkSelectSchema = createSelectSchema(recordLinks)
export const recordLinkInsertSchema = createInsertSchema(recordLinks)
