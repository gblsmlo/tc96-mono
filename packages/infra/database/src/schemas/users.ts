import { boolean, integer, pgTable, text } from 'drizzle-orm/pg-core'
import { timestamps } from './columns'

// The persistence model of users. The contract of what a user is lives in @tc96/users, by hand (ADR-0011);
// test/contracts.test.ts fails when the two drift apart.
export const users = pgTable('users', {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  name: text().notNull(),
  email: text().notNull().unique(),
  emailVerified: boolean().notNull().default(false),
  image: text(),
  ...timestamps,
})
