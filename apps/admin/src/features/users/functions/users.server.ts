import type { ListUsersQuery } from '@tc96/users/contract'
import { createApiClient, forbiddenFrom } from '../../core'

/** The page, or `Forbidden` when the api answers 403 (no active organization, or no `user:list`); any other failure throws. */
export async function listUsers(query: ListUsersQuery) {
  const { data: page, error } = await createApiClient().users.get({ query })
  if (error?.status === 403) return forbiddenFrom(error.value)
  if (error) throw error
  return page
}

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

/**
 * The updated user, or an expected refusal as a value: `'not-found'` on a 404 (the user is no longer a member of the
 * active organization), `Forbidden` on a 403. Any other failure throws.
 */
export async function updateUser({ id, ...patch }: { id: number; name: string }) {
  const { data: user, error } = await createApiClient().users({ id }).patch(patch)
  if (error?.status === 404) return 'not-found' as const
  if (error?.status === 403) return forbiddenFrom(error.value)
  if (error) throw error
  return user
}
