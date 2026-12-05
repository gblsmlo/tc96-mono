import { createApiClient } from './api-client'
import { forbiddenFrom } from './forbidden'

/**
 * One user, read from the api: the user, or `null` when the api answers 404, which the route
 * turns into its not-found screen, or `Forbidden` on a 403, which it turns into its no-permission
 * state. Any other failure is thrown, for the route's error screen.
 */
export async function getUser(id: number) {
  const { data: user, error } = await createApiClient().users({ id }).get()
  if (error?.status === 404) return null
  if (error?.status === 403) return forbiddenFrom(error.value)
  if (error) throw error
  return user
}
