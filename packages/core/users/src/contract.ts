import { z } from 'zod'

// The users contract: the Zod schemas of every door (api routes, admin server functions) and the types inferred from
// them. Written here, by hand: the table lives in @tc96/database, and its test/contracts.test.ts fails when
// this contract and the table drift apart.

const userFieldRules = {
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().toLowerCase().pipe(z.email()),
}

export const createUserBody = z.object(userFieldRules).strict()

// The name only. The email is left out on purpose (AUTHZ-01, gap L3b): the row is one identity shared by every
// organization of the user, so an organization's operator who changed it, plus a password reset, would take over the
// account in the other organizations. Only the person changes their own email, through Better Auth's verified
// `changeEmail`. `.strict()` refuses an `email` key with a 422.
// `{}` is refused here, before the store has nothing to write. `.refine()` goes last.
export const updateUserBody = z
  .object({ name: userFieldRules.name })
  .partial()
  .strict()
  .refine((body) => Object.keys(body).length > 0, { message: 'Send at least one field' })

// Decides which columns leave: the store selects exactly these keys (its type is `Record<keyof User, column>`).
// test/public-fields.test.ts pins the list, and a new column of the table stays private until someone adds it here.
// The email is a plain string: a stricter format would refuse rows written before it. Never `.strict()`: Elysia would
// answer an extra field with a 422 that echoes the row.
export const userResponse = z.object({
  id: z.number().int(),
  name: z.string(),
  email: z.string(),
  emailVerified: z.boolean(),
  image: z.string().nullable(),
  createdAt: z.date(),
  updatedAt: z.date(),
})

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

// The business "no" of each command, declared before a use-case returns it (DF-MONO-02); the api maps each one to a
// status in `features/users/users.refusals.ts`.
export const createUserRefusal = z.enum(['email-taken'])
export const updateUserRefusal = z.enum(['actor-not-member', 'owner-only'])
export const removeMemberRefusal = z.enum(['self', 'not-member', 'actor-not-member', 'owner-only', 'last-owner'])

export type User = z.infer<typeof userResponse>
export type CreateUserBody = z.infer<typeof createUserBody>
export type UpdateUserBody = z.infer<typeof updateUserBody>
export type ListUsersQuery = z.infer<typeof listUsersQuery>
export type UserPage = z.infer<typeof userPage>
export type CreateUserRefusal = z.infer<typeof createUserRefusal>
export type UpdateUserRefusal = z.infer<typeof updateUserRefusal>
export type RemoveMemberRefusal = z.infer<typeof removeMemberRefusal>
