import { createServerFn } from '@tanstack/react-start'
import { listUsersQuery, type ListUsersQuery } from '@tc96/users/contract'
import { createApiClient } from './api-client'
import { forbiddenFrom } from './forbidden'

/**
 * One page of users, read from the api. A server function is a public endpoint, so it validates
 * its own input with the package's `listUsersQuery`, the same schema the api validates with.
 */
export const listUsersFn = createServerFn({ method: 'GET' })
  .validator(listUsersQuery)
  .handler(async ({ data }) => listUsers(data))

/** The page, or `Forbidden` when the api answers 403 (no active organization, or no `user:list`); any other failure throws. */
export async function listUsers(query: ListUsersQuery) {
  const { data: page, error } = await createApiClient().users.get({ query })
  if (error?.status === 403) return forbiddenFrom(error.value)
  if (error) throw error
  return page
}
