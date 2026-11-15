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

/**
 * A hint for the email field, never the decision: `false` when another member of the active organization has the
 * email. GET /users has no email filter, so this reads a page and filters by email here. It sees the members of the
 * active organization only (AUTHZ-01), and a 403 answers `true`, the neutral result: the field validator never
 * throws, and the api's 409 on save decides, for an email of any organization.
 */
export async function isEmailAvailable({ email, excludeId }: { email: string; excludeId: number }) {
  const { data: page, error } = await createApiClient().users.get({ query: { limit: 100, offset: 0 } })
  if (error?.status === 403) return true
  if (error) throw error
  return !page.items.some((user) => user.id !== excludeId && user.email.toLowerCase() === email)
}
