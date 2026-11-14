import { integer, pgTable } from 'drizzle-orm/pg-core'
import { authSchema, timestamps, userColumns } from '@tc96/auth-schemas/tables'

// The fixture consumer: a `users` table identical to tc96-mono's (`packages/infra/database/src/schemas/users.ts`),
// built with the package's own builders, plus the six auth tables of `authSchema`. `createAuth` gets this module
// as its `schema`, as a consumer passes the namespace of its own database schemas module. The tests of
// `config` and `api` import it as `@tc96/auth-testing/schema`; `schemas` keeps its own hand-written copy.
export const users = pgTable('users', {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  ...userColumns,
  ...timestamps,
})

export const { organizations, sessions, accounts, verifications, members, invitations } = authSchema({ users })
