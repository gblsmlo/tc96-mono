import { integer, pgTable, text, timestamp } from 'drizzle-orm/pg-core'
import { createInsertSchema, createSelectSchema, createUpdateSchema } from 'drizzle-zod'
import { z } from 'zod'

/**
 * The users table and the three base schemas generated from it: the single source of truth for
 * the shape of a user. Everything else derives from here: the contract narrows the base schemas
 * (contract.ts), the types are inferred (types.ts), and each app's migrations are generated from
 * the table (drizzle-kit reads this file and ignores the Zod exports).
 *
 * Column names become snake_case through `casing` in each app's drizzle config and client.
 */

const timestamps = {
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp({ withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
}

export const users = pgTable('users', {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  name: text().notNull(),
  email: text().notNull().unique(),
  ...timestamps,
})

/**
 * The rules of the columns a caller may write, as callbacks, so the generated schema keeps its
 * nullability (DRZ-ZOD-02, DRZ-ZOD-05). Field rules only: an object-level `.refine()` here would
 * stop the contract from calling `.pick()` on the base (Zod 4 throws).
 *
 * - `name`: trimmed, 2 to 120 characters.
 * - `email`: trimmed, lowercased, a valid address.
 */
const columnRules = {
  name: (s: z.ZodString) => s.trim().min(2).max(120),
  email: (s: z.ZodString) => s.trim().toLowerCase().pipe(z.email()),
}

/**
 * Every column, as the database holds it. Never a response as is: the contract picks from it
 * (DRZ-ZOD-03).
 */
export const userSelectSchema = createSelectSchema(users)

/**
 * Every column the table accepts on insert, with the rules. Never a request body as is: the
 * contract picks the fields a caller may send.
 */
export const userInsertSchema = createInsertSchema(users, columnRules)

/**
 * Every column the table accepts on update, all optional, with the rules. `{}` passes here; the
 * contract refuses it before it reaches `set()`, which would throw "No values to set" (DRZ-ZOD-06).
 */
export const userUpdateSchema = createUpdateSchema(users, columnRules)
