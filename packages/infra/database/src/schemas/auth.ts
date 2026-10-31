import { index, integer, pgEnum, pgTable, text, timestamp, unique } from 'drizzle-orm/pg-core'
import { createInsertSchema, createSelectSchema, createUpdateSchema } from 'drizzle-zod'
import { timestamps } from './columns'
import { users } from './users'

const userId = () =>
  integer()
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' })

// Better Auth's organization plugin, as a workspace (ADR-0001 §1). Not tenant-scoped itself: the allowlist
// of test/tenancy.test.ts names these tables.
export const organizations = pgTable('organizations', {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  name: text().notNull(),
  slug: text().notNull().unique(),
  logo: text(),
  metadata: text(),
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
})

// The role vocabulary; `workspaceRoles` in @tc96/workspaces/contract/query must list the same values.
export const memberRole = pgEnum('member_role', ['owner', 'admin', 'member'])

// A membership is archived, never deleted (`archivedAt`): the member keeps their records.
export const members = pgTable(
  'members',
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    organizationId: integer()
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    userId: userId(),
    role: memberRole().notNull().default('member'),
    archivedAt: timestamp({ withTimezone: true }),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    unique('members_organization_id_user_id_unique').on(table.organizationId, table.userId),
    index('members_user_id_idx').on(table.userId),
  ],
)

// The tables as Zod, with no business rule: @tc96/workspaces narrows these and adds the rules.
export const organizationSelectSchema = createSelectSchema(organizations)
export const organizationInsertSchema = createInsertSchema(organizations)
export const organizationUpdateSchema = createUpdateSchema(organizations)
export const memberSelectSchema = createSelectSchema(members)
export const memberInsertSchema = createInsertSchema(members)
export const memberUpdateSchema = createUpdateSchema(members)

// The plugin's table; its HTTP paths are closed and no door of the template writes it.
export const invitations = pgTable(
  'invitations',
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    organizationId: integer()
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    email: text().notNull(),
    role: text(),
    status: text().notNull().default('pending'),
    expiresAt: timestamp({ withTimezone: true }).notNull(),
    inviterId: userId(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('invitations_organization_id_idx').on(table.organizationId)],
)

export const sessions = pgTable(
  'sessions',
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    token: text().notNull().unique(),
    expiresAt: timestamp({ withTimezone: true }).notNull(),
    ipAddress: text(),
    userAgent: text(),
    userId: userId(),
    activeOrganizationId: integer().references(() => organizations.id, { onDelete: 'set null' }),
    ...timestamps,
  },
  (table) => [index('sessions_user_id_idx').on(table.userId)],
)

export const accounts = pgTable(
  'accounts',
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    accountId: text().notNull(),
    providerId: text().notNull(),
    userId: userId(),
    accessToken: text(),
    refreshToken: text(),
    idToken: text(),
    accessTokenExpiresAt: timestamp({ withTimezone: true }),
    refreshTokenExpiresAt: timestamp({ withTimezone: true }),
    scope: text(),
    password: text(),
    ...timestamps,
  },
  (table) => [index('accounts_user_id_idx').on(table.userId)],
)

export const verifications = pgTable(
  'verifications',
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    identifier: text().notNull(),
    value: text().notNull(),
    expiresAt: timestamp({ withTimezone: true }).notNull(),
    ...timestamps,
  },
  (table) => [index('verifications_identifier_idx').on(table.identifier)],
)
