import { idParam } from '@tc96/shared/contract/query'
import { z } from 'zod'

// The schemas that need no table: what a caller asks for, not what a user is. The admin's browser
// bundle validates its URL with these, so this file imports nothing from `@tc96/database`, or the
// table definition would ship to the browser (apps/admin/test/build.test.ts checks it).

export const listUsersQuery = z
  .object({
    limit: z.coerce.number().int().min(1).max(100).default(20),
    offset: z.coerce.number().int().min(0).default(0),
  })
  .strict()

// The `:id` of a user, from a path (a string) or from a server function (a number).
export const userIdParams = z.object({ id: idParam })

// The write rules, once. The table-bound `createUserBody` and `updateUserBody` (user.ts) take their keys and
// their rules from this object, so the browser form and the api cannot drift (ADR-0006).
export const userFieldRules = {
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().toLowerCase().pipe(z.email()),
}

export const userWriteInput = z.object(userFieldRules).strict()
export const createUserInput = userWriteInput

// `{}` is refused: `set()` would throw "No values to set". `.refine()` goes last.
export const updateUserInput = z
  .object(userFieldRules)
  .partial()
  .strict()
  .refine((body) => Object.keys(body).length > 0, { message: 'Send at least one field' })

export type ListUsersQuery = z.infer<typeof listUsersQuery>
export type UserIdParams = z.infer<typeof userIdParams>
