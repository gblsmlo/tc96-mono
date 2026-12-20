import { createServerFn } from '@tanstack/react-start'
import { createUserBody, listUsersQuery } from '@tc96/users/contract'
import { z } from 'zod'
import { getUser, listUsers, updateUser } from './users.server'

// A server function is a public endpoint: each one validates its own input, with the package's schema where the api
// has one.
export const listUsersFn = createServerFn({ method: 'GET' })
  .validator(listUsersQuery)
  .handler(async ({ data }) => listUsers(data))

export const getUserFn = createServerFn({ method: 'GET' })
  .validator(z.strictObject({ id: z.number().int().positive() }))
  .handler(async ({ data }) => getUser(data.id))

// The name only: PATCH /users/:id takes no email (AUTHZ-01, gap L3b), which only the person changes, through Better
// Auth's verified `changeEmail`.
export const updateUserInput = z.strictObject({
  id: z.number().int().positive(),
  name: createUserBody.shape.name,
})

export const updateUserFn = createServerFn({ method: 'POST' })
  .validator(updateUserInput)
  .handler(async ({ data }) => updateUser(data))
