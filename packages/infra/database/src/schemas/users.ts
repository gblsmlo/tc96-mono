import { boolean, integer, pgTable, text, timestamp } from 'drizzle-orm/pg-core'
import { timestamps } from './columns'

// The persistence model of users. The contract of what a user is lives in @tc96/users, by hand;
// test/contracts.test.ts fails when the two drift apart.
export const users = pgTable('users', {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  name: text().notNull(),
  email: text().notNull().unique(),
  emailVerified: boolean().notNull().default(false),
  image: text(),
  // The platform role and the ban of Better Auth's `admin` plugin, above every organization: never part of the users
  // contract, which an organization's admin reads.
  role: text(),
  banned: boolean().default(false),
  banReason: text(),
  banExpires: timestamp({ withTimezone: true }),
  ...timestamps,
})
