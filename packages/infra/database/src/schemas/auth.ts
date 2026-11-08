import { authSchema } from '@tc96/core-auth-schemas/tables'
import { users } from './users'

/**
 * The Better Auth tables (with the organization plugin), from the tc96-core auth family: the columns, foreign keys
 * and indexes live in `@tc96/core-auth-schemas`, and drizzle-kit migrates them here like any other table. Change
 * them in tc96-core and bump the family's version, then run `db:generate`.
 */
export const { organizations, sessions, accounts, verifications, members, invitations } = authSchema({ users })
