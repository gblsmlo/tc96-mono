import { boolean, integer, pgTable, text } from 'drizzle-orm/pg-core'
import { authSchema, timestamps } from '../src/tables'

// The fixture consumer: a `users` table identical to tc96-mono's (`packages/infra/database/src/schemas/users.ts`),
// written out by hand rather than with `userColumns`, so the factory is checked against the consumer's own table.
export const users = pgTable('users', {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  name: text().notNull(),
  email: text().notNull().unique(),
  emailVerified: boolean().notNull().default(false),
  image: text(),
  ...timestamps,
})

export const { organizations, sessions, accounts, verifications, members, invitations } = authSchema({ users })
