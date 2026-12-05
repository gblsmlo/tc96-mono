import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { updateUser } from '../api/update-user'

// The name only: PATCH /users/:id takes no email (AUTHZ-01, gap L3b), which only the person changes, through Better
// Auth's verified `changeEmail`.
const updateUserInput = z.object({
  id: z.number().int().positive(),
  name: z.string().trim().min(2).max(120),
})

export const updateUserFn = createServerFn({ method: 'POST' })
  .validator(updateUserInput)
  .handler(async ({ data }) => updateUser(data))
