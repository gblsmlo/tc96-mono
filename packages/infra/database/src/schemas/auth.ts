import { type AnyPgColumn, index, integer, pgTable, text, timestamp } from 'drizzle-orm/pg-core'
import { timestamps } from './columns'
import { users } from './users'

/**
 * The Better Auth tables (the organization plugin with teams, and the `admin` plugin), as plain drizzle tables of this
 * database:
 * Better Auth's user is the `users` row (`usePlural`, `generateId: 'serial'` in `createAuth` of `@tc96/auth-config`).
 * Customizing one is plain drizzle editing: change the columns here and run `db:generate`. Better Auth checks the
 * tables against what it writes on the first query, so a column it needs that goes missing fails the tests of
 * `@tc96/auth-config` and `@tc96/auth-api`. Never `npx auth generate` nor `auth migrate`.
 *
 * Every `id` is an integer identity, and every foreign key an integer; foreign key names follow drizzle-kit's
 * convention (`<table>_<column>_<target>_<column>_fk`). No Zod schema: Better Auth validates its own routes, and no
 * contract reads these rows, which hold tokens and the password hash.
 */

const id = () => integer().primaryKey().generatedAlwaysAsIdentity()

const userId = () =>
  integer()
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' })

const organizationId = () =>
  integer()
    .notNull()
    .references(() => organizations.id, { onDelete: 'cascade' })

export const organizations = pgTable('organizations', {
  id: id(),
  name: text().notNull(),
  slug: text().notNull().unique(),
  logo: text(),
  metadata: text(),
  createdAt: timestamps.createdAt,
})

export const sessions = pgTable(
  'sessions',
  {
    id: id(),
    token: text().notNull().unique(),
    expiresAt: timestamp({ withTimezone: true }).notNull(),
    ipAddress: text(),
    userAgent: text(),
    userId: userId(),
    activeOrganizationId: integer().references(() => organizations.id, { onDelete: 'set null' }),
    activeTeamId: integer().references((): AnyPgColumn => teams.id, { onDelete: 'set null' }),
    impersonatedBy: integer().references(() => users.id, { onDelete: 'cascade' }),
    ...timestamps,
  },
  (table) => [index('sessions_user_id_idx').on(table.userId)],
)

export const accounts = pgTable(
  'accounts',
  {
    id: id(),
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
    id: id(),
    identifier: text().notNull(),
    value: text().notNull(),
    expiresAt: timestamp({ withTimezone: true }).notNull(),
    ...timestamps,
  },
  (table) => [index('verifications_identifier_idx').on(table.identifier)],
)

export const members = pgTable(
  'members',
  {
    id: id(),
    organizationId: organizationId(),
    userId: userId(),
    role: text().notNull().default('member'),
    createdAt: timestamps.createdAt,
  },
  (table) => [
    index('members_organization_id_idx').on(table.organizationId),
    index('members_user_id_idx').on(table.userId),
  ],
)

export const invitations = pgTable(
  'invitations',
  {
    id: id(),
    organizationId: organizationId(),
    email: text().notNull(),
    role: text(),
    status: text().notNull().default('pending'),
    expiresAt: timestamp({ withTimezone: true }).notNull(),
    inviterId: userId(),
    // Better Auth writes the workspaces of an invitation as one string of ids joined by commas.
    teamId: text(),
    createdAt: timestamps.createdAt,
  },
  (table) => [
    index('invitations_organization_id_idx').on(table.organizationId),
    index('invitations_email_idx').on(table.email),
  ],
)

/** A workspace of an organization: Better Auth's team. */
export const teams = pgTable(
  'teams',
  {
    id: id(),
    name: text().notNull(),
    organizationId: organizationId(),
    memberCount: integer().notNull().default(0),
    ...timestamps,
  },
  (table) => [index('teams_organization_id_idx').on(table.organizationId)],
)

/** A member of a workspace. `membershipKey` is Better Auth's unique key of one user in one team. */
export const teamMembers = pgTable(
  'team_members',
  {
    id: id(),
    teamId: integer()
      .notNull()
      .references(() => teams.id, { onDelete: 'cascade' }),
    userId: userId(),
    membershipKey: text().unique(),
    createdAt: timestamps.createdAt,
  },
  (table) => [index('team_members_team_id_idx').on(table.teamId), index('team_members_user_id_idx').on(table.userId)],
)

/**
 * One failed sign-in for an email, which the api counts to refuse the sixth within 15 minutes. Not a Better Auth
 * table: the api writes it beside Better Auth, before any user or organization is known, so it holds no tenant data and
 * no user id (an unknown email fails too). Rows older than the window are deleted by the next failure.
 */
export const signInAttempts = pgTable(
  'sign_in_attempts',
  {
    id: id(),
    email: text().notNull(),
    attemptedAt: timestamp({ withTimezone: true }).notNull(),
  },
  (table) => [
    index('sign_in_attempts_email_attempted_at_idx').on(table.email, table.attemptedAt),
    index('sign_in_attempts_attempted_at_idx').on(table.attemptedAt),
  ],
)
