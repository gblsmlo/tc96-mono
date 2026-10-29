import type { z } from 'zod'
import type { userResponse } from './contract'
import type { userInsertSchema, userSelectSchema, userUpdateSchema } from './schema'

/**
 * The user types, all inferred, none written by hand. Two sources:
 *
 * - the base schemas of schema.ts: what the database holds and accepts (`UserSelect`,
 *   `UserCreate`, `UserUpdate`);
 * - the contract's response: what leaves (`User`).
 *
 * Type-only imports, so this file adds nothing at runtime and a browser bundle can import it.
 */

/**
 * The row as the database holds it, every column. It types what a query reads, never what a
 * function returns to its caller: that is {@link User} (DRZ-ZOD-03). Today both have the same
 * fields; they part the day the table gains a column that must not leave.
 */
export type UserSelect = z.infer<typeof userSelectSchema>

/**
 * A user as it leaves the package: the fields of `publicUserFields`.
 */
export type User = z.infer<typeof userResponse>

/**
 * Every column the table accepts on insert, timestamps included. Wider than a request body
 * (`CreateUserBody`), so it types what the server writes on its own, such as a seed, never a body.
 */
export type UserCreate = z.infer<typeof userInsertSchema>

/**
 * Every column the table accepts on update, each optional, so `{}` fits. The request side is
 * `UpdateUserBody`, which refuses `{}`.
 */
export type UserUpdate = z.infer<typeof userUpdateSchema>
