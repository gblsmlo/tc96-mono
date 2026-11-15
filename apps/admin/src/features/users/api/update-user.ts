import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { createApiClient } from './api-client'
import { forbiddenFrom } from './forbidden'

const updateUserInput = z.object({
  id: z.number().int().positive(),
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().toLowerCase().pipe(z.email()),
})

export const updateUserFn = createServerFn({ method: 'POST' })
  .validator(updateUserInput)
  .handler(async ({ data }) => updateUser(data))

/**
 * The updated user, or an expected refusal as a value: `'email-taken'` on a 409, `'not-found'` on a 404 (the user is
 * no longer a member of the active organization), `Forbidden` on a 403. Any other failure throws.
 */
export async function updateUser({ id, ...patch }: { id: number; name: string; email: string }) {
  const { data: user, error } = await createApiClient().users({ id }).patch(patch)
  if (error?.status === 409) return 'email-taken' as const
  if (error?.status === 404) return 'not-found' as const
  if (error?.status === 403) return forbiddenFrom(error.value)
  if (error) throw error
  return user
}
