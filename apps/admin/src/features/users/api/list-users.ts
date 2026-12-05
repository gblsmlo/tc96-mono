import type { ListUsersQuery } from '@tc96/users/contract'
import { createApiClient } from './api-client'
import { forbiddenFrom } from './forbidden'

/** The page, or `Forbidden` when the api answers 403 (no active organization, or no `user:list`); any other failure throws. */
export async function listUsers(query: ListUsersQuery) {
  const { data: page, error } = await createApiClient().users.get({ query })
  if (error?.status === 403) return forbiddenFrom(error.value)
  if (error) throw error
  return page
}
