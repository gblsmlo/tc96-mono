import { index, integer, pgTable } from 'drizzle-orm/pg-core'
import {
  accountColumns,
  invitationColumns,
  memberColumns,
  organizationColumns,
  sessionColumns,
  timestamps,
  verificationColumns,
  type UsersTable,
} from './auth-columns'

const id = () => integer().primaryKey().generatedAlwaysAsIdentity()

/**
 * The six tables Better Auth (with the organization plugin) reads and writes, bound to the consumer's `users`.
 * Columns, defaults, foreign keys, indexes and index names are those of tc96-mono's
 * `packages/infra/database/src/schemas/auth.ts`, so a consumer that already has these tables gets no migration
 * when it adopts the factory (ADR-0002). Foreign key names follow drizzle-kit's convention
 * (`<table>_<column>_<target>_<column>_fk`), which derives from the table and column names alone.
 */
export const authSchema = ({ users }: { users: UsersTable }) => {
  const organizations = pgTable('organizations', {
    id: id(),
    ...organizationColumns(),
    createdAt: timestamps.createdAt,
  })

  const sessions = pgTable(
    'sessions',
    { id: id(), ...sessionColumns(users, organizations), ...timestamps },
    (table) => [index('sessions_user_id_idx').on(table.userId)],
  )

  const accounts = pgTable('accounts', { id: id(), ...accountColumns(users), ...timestamps }, (table) => [
    index('accounts_user_id_idx').on(table.userId),
  ])

  const verifications = pgTable('verifications', { id: id(), ...verificationColumns(), ...timestamps }, (table) => [
    index('verifications_identifier_idx').on(table.identifier),
  ])

  const members = pgTable(
    'members',
    { id: id(), ...memberColumns(users, organizations), createdAt: timestamps.createdAt },
    (table) => [
      index('members_organization_id_idx').on(table.organizationId),
      index('members_user_id_idx').on(table.userId),
    ],
  )

  const invitations = pgTable(
    'invitations',
    { id: id(), ...invitationColumns(users, organizations), createdAt: timestamps.createdAt },
    (table) => [
      index('invitations_organization_id_idx').on(table.organizationId),
      index('invitations_email_idx').on(table.email),
    ],
  )

  return { organizations, sessions, accounts, verifications, members, invitations }
}

/** The schema `createAuth` receives: the consumer's `users` plus the six tables of `authSchema`. */
export type AuthSchema = { users: UsersTable } & ReturnType<typeof authSchema>
