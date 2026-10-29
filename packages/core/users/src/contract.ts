import { z } from 'zod'
import { userInsertSchema, userSelectSchema, userUpdateSchema } from './schema'

/**
 * The contract of users: what a caller may send and what leaves, for every door that takes a
 * request from outside (the api routes, the admin server functions). Each schema is narrowed from a
 * base schema of schema.ts, never written by hand (DRZ-ZOD-01), and each type is inferred from it.
 *
 * What lives here is what more than one door uses. A schema only one door needs (the api's path
 * params, say) lives in that door.
 */

/**
 * The columns of a user that leave this package, and the one place that decides them. The
 * response picks them and the repository reads only them, so a column added to the table stays
 * out of every answer until someone adds it here (DRZ-ZOD-03, OWASP API3:2023).
 *
 * The same `{ column: true }` shape is what Zod's `.pick()` and Drizzle's `columns` take.
 */
export const publicUserFields = {
  id: true,
  name: true,
  email: true,
  createdAt: true,
  updatedAt: true,
} as const

/**
 * The body that creates a user: a name and an email, nothing else. `id` and the timestamps are
 * the database's, and a body that sends them is refused (`.strict()`, a 422 in the api).
 */
export const createUserBody = userInsertSchema.pick({ name: true, email: true }).strict()

/**
 * The body that changes a user: the fields to change, at least one. `{}` is refused here, before
 * it reaches `set()` (DRZ-ZOD-06). The `.refine()` comes last, after the `.pick()`, because Zod 4
 * refuses `.pick()` on a refined schema.
 */
export const updateUserBody = userUpdateSchema
  .pick({ name: true, email: true })
  .strict()
  .refine((body) => Object.keys(body).length > 0, { message: 'Send at least one field' })

/**
 * One user as it leaves: only {@link publicUserFields}. Never `.strict()`: on a response, Elysia
 * answers an extra field with a 422 whose body echoes the whole row, hidden field included.
 */
export const userResponse = userSelectSchema.pick(publicUserFields)

/**
 * One page of users. A query string carries only strings, so the numbers are coerced, with
 * bounds and defaults.
 *
 * - `limit`: 1 to 100, 20 when absent.
 * - `offset`: 0 or more, 0 when absent.
 */
export const listUsersQuery = z
  .object({
    limit: z.coerce.number().int().min(1).max(100).default(20),
    offset: z.coerce.number().int().min(0).default(0),
  })
  .strict()

export const userPage = z.object({
  items: z.array(userResponse),
  total: z.number().int(),
  hasMore: z.boolean(),
})

export type CreateUserBody = z.infer<typeof createUserBody>
export type UpdateUserBody = z.infer<typeof updateUserBody>
export type ListUsersQuery = z.infer<typeof listUsersQuery>
export type UserPage = z.infer<typeof userPage>
