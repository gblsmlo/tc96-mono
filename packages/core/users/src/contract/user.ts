import { userInsertSchema, userSelectSchema, userUpdateSchema } from '@tc96/database/schemas'
import { z } from 'zod'

// The schemas built on the users table, and the types inferred from them. Business rules are added
// here, on top of the table's schemas. Importing this file brings the table along: a browser bundle
// imports `query.ts` instead, through `@tc96/users/contract/query`.

// `.extend()` replaces the base field, nullability included: a nullable column needs `.nullable()`.
const userFieldRules = {
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().toLowerCase().pipe(z.email()),
}

// What a new user must carry. Better Auth creates every user, so its `user.create.before` hook
// parses with this, not a route.
export const createUserBody = userInsertSchema.pick({ name: true, email: true }).extend(userFieldRules).strict()

// `{}` is refused here, before `set()` throws "No values to set". `.refine()` goes last: Zod 4
// refuses `.pick()` on a refined schema.
export const updateUserBody = userUpdateSchema
  .pick({ name: true, email: true })
  .extend(userFieldRules)
  .partial()
  .strict()
  .refine((body) => Object.keys(body).length > 0, { message: 'Send at least one field' })

// Decides which columns leave: the repository reads only its keys. Hide a column with `.omit()`;
// test/public-fields.test.ts pins the list. Never `.strict()`: Elysia would answer an extra field
// with a 422 that echoes the row.
export const userResponse = userSelectSchema

export const userPage = z.object({
  items: z.array(userResponse),
  total: z.number().int(),
  hasMore: z.boolean(),
})

export type User = z.infer<typeof userResponse>
export type CreateUserBody = z.infer<typeof createUserBody>
export type UpdateUserBody = z.infer<typeof updateUserBody>
export type UserPage = z.infer<typeof userPage>
