import { boolean, integer, text, timestamp, type AnyPgColumn, type PgTable } from 'drizzle-orm/pg-core'

/**
 * Any pg table whose `id` is an `integer()` column: the `users` table of the consumer, or an `organizations`
 * table it built by hand with `organizationColumns()`. A text, uuid, `serial`, `smallint` or `bigint` `id` does not
 * satisfy it: the foreign keys of the factory are `integer`.
 */
export type UsersTable = PgTable & { id: AnyPgColumn<{ dataType: 'number'; data: number; columnType: 'PgInteger' }> }
export type OrganizationsTable = UsersTable

/**
 * `{ createdAt, updatedAt }`, identical to the `timestamps` of tc96-mono's `@tc96/database`. A table that keeps
 * only the creation date spreads `{ createdAt: timestamps.createdAt }`: drizzle builds a column per table from
 * the same builder.
 */
export const timestamps = {
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp({ withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
}

/** The columns Better Auth requires in `users`, without the `id` (the consumer owns the table and its key). */
export const userColumns = {
  name: text().notNull(),
  email: text().notNull().unique(),
  emailVerified: boolean().notNull().default(false),
  image: text(),
}

const userId = (users: UsersTable) =>
  integer()
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' })

const organizationId = (organizations: OrganizationsTable) =>
  integer()
    .notNull()
    .references(() => organizations.id, { onDelete: 'cascade' })

export const sessionColumns = (users: UsersTable, organizations: OrganizationsTable) => ({
  token: text().notNull().unique(),
  expiresAt: timestamp({ withTimezone: true }).notNull(),
  ipAddress: text(),
  userAgent: text(),
  userId: userId(users),
  activeOrganizationId: integer().references(() => organizations.id, { onDelete: 'set null' }),
})

export const accountColumns = (users: UsersTable) => ({
  accountId: text().notNull(),
  providerId: text().notNull(),
  userId: userId(users),
  accessToken: text(),
  refreshToken: text(),
  idToken: text(),
  accessTokenExpiresAt: timestamp({ withTimezone: true }),
  refreshTokenExpiresAt: timestamp({ withTimezone: true }),
  scope: text(),
  password: text(),
})

export const verificationColumns = () => ({
  identifier: text().notNull(),
  value: text().notNull(),
  expiresAt: timestamp({ withTimezone: true }).notNull(),
})

export const organizationColumns = () => ({
  name: text().notNull(),
  slug: text().notNull().unique(),
  logo: text(),
  metadata: text(),
})

export const memberColumns = (users: UsersTable, organizations: OrganizationsTable) => ({
  organizationId: organizationId(organizations),
  userId: userId(users),
  role: text().notNull().default('member'),
})

export const invitationColumns = (users: UsersTable, organizations: OrganizationsTable) => ({
  organizationId: organizationId(organizations),
  email: text().notNull(),
  role: text(),
  status: text().notNull().default('pending'),
  expiresAt: timestamp({ withTimezone: true }).notNull(),
  inviterId: userId(users),
})
