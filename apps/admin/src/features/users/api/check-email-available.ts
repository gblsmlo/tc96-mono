import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { createApiClient } from './api-client'

const checkEmailAvailableInput = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()),
  excludeId: z.number().int().positive(),
})

export const checkEmailAvailableFn = createServerFn({ method: 'GET' })
  .validator(checkEmailAvailableInput)
  .handler(async ({ data }) => isEmailAvailable(data))

export async function isEmailAvailable({ email, excludeId }: { email: string; excludeId: number }) {
  // GET /users has no email filter, so this reads a page and filters by email client-side.
  const { data: page, error } = await createApiClient().users.get({ query: { limit: 100, offset: 0 } })
  if (error) throw error
  return !page.items.some((user) => user.id !== excludeId && user.email.toLowerCase() === email)
}
