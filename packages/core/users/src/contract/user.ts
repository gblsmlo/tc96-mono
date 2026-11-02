import { userInsertSchema, userSelectSchema, userUpdateSchema } from '@tc96/database/schemas'
import { z } from 'zod'
import { userFieldRules } from './query'

// The schemas built on the users table, and the types inferred from them. Business rules are added
// here, on top of the table's schemas. Importing this file brings the table along: a browser bundle
// imports `query.ts` instead, through `@tc96/users/contract/query`.

// The field rules live in query.ts, once; the keys picked from the table are the rules' own keys.
// `.extend()` replaces the base field, nullability included: a nullable column needs `.nullable()`.
const pick = Object.fromEntries(Object.keys(userFieldRules).map((key) => [key, true])) as {
  [K in keyof typeof userFieldRules]: true
}

// What a new user must carry. Better Auth creates every user, so its `user.create.before` hook
// parses with this, not a route.
export const createUserBody = userInsertSchema.pick(pick).extend(userFieldRules).strict()

// `{}` is refused here, before `set()` throws "No values to set". `.refine()` goes last: Zod 4
// refuses `.pick()` on a refined schema.
export const updateUserBody = userUpdateSchema
  .pick(pick)
  .extend(userFieldRules)
  .partial()
  .strict()
  .refine((body) => Object.keys(body).length > 0, { message: 'Send at least one field' })

// Decides which columns leave: the repository reads only its keys. Hide a column with `.omit()`;
// test/public-fields.test.ts pins the list. Never `.strict()`: Elysia would answer an extra field
// with a 422 that echoes the row.
// `image` stays out: Better Auth stores whatever a member sent, and every other member would download it (final G3).
export const userResponse = userSelectSchema.omit({ image: true })

export const userPage = z.object({
  items: z.array(userResponse),
  total: z.number().int(),
  hasMore: z.boolean(),
})

export type User = z.infer<typeof userResponse>
export type CreateUserBody = z.infer<typeof createUserBody>
export type UpdateUserBody = z.infer<typeof updateUserBody>
export type UserPage = z.infer<typeof userPage>
