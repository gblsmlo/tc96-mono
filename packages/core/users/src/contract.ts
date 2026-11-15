import { userInsertSchema, userSelectSchema, userUpdateSchema } from '@tc96/database/schemas'
import { z } from 'zod'

// The users contract: the Zod schemas of every door (api routes, admin server functions) and the
// types inferred from them. Business rules are added here, on top of the table's schemas.

// `.extend()` replaces the base field, nullability included: a nullable column needs `.nullable()`.
const userFieldRules = {
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().toLowerCase().pipe(z.email()),
}

export const createUserBody = userInsertSchema.pick({ name: true, email: true }).extend(userFieldRules).strict()

// The name only. The email is left out on purpose (AUTHZ-01, gap L3b): the row is one identity shared by every
// organization of the user, so an organization's operator who changed it, plus a password reset, would take over the
// account in the other organizations. Only the person changes their own email, through Better Auth's verified
// `changeEmail`. `.strict()` refuses an `email` key with a 422.
// `{}` is refused here, before `set()` throws "No values to set". `.refine()` goes last: Zod 4
// refuses `.pick()` on a refined schema.
export const updateUserBody = userUpdateSchema
  .pick({ name: true })
  .extend({ name: userFieldRules.name })
  .partial()
  .strict()
  .refine((body) => Object.keys(body).length > 0, { message: 'Send at least one field' })

// Decides which columns leave: the repository reads only its keys. Hide a column with `.omit()`;
// test/public-fields.test.ts pins the list. Never `.strict()`: Elysia would answer an extra field
// with a 422 that echoes the row.
export const userResponse = userSelectSchema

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

export type User = z.infer<typeof userResponse>
export type CreateUserBody = z.infer<typeof createUserBody>
export type UpdateUserBody = z.infer<typeof updateUserBody>
export type ListUsersQuery = z.infer<typeof listUsersQuery>
export type UserPage = z.infer<typeof userPage>
