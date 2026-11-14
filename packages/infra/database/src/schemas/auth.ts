import { authSchema } from '@tc96/auth-schemas/tables'
import { users } from './users'

/**
 * The Better Auth tables (with the organization plugin), from the auth family of this repository: the columns,
 * foreign keys and indexes live in `@tc96/auth-schemas/tables` (`packages/auth/schemas`) until phase 2 of TPL-01
 * declares them here as concrete tables, and drizzle-kit migrates them here like any other table. After changing
 * them, run `db:generate`.
 */
export const { organizations, sessions, accounts, verifications, members, invitations } = authSchema({ users })
