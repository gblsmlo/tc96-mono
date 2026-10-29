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
export const userIdParams = z.object({ id: z.coerce.number().int().positive() })

export type ListUsersQuery = z.infer<typeof listUsersQuery>
export type UserIdParams = z.infer<typeof userIdParams>
