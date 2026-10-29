import { createServerFn } from '@tanstack/react-start'
import { listUsersQuery } from '@tc96/users/contract/query'
import { createApiClient } from './api-client'

/**
 * One page of users, read from the api. A server function is a public endpoint, so it validates
 * its own input with the package's `listUsersQuery`, the same schema the api validates with.
 */
export const listUsersFn = createServerFn({ method: 'GET' })
  .validator(listUsersQuery)
  .handler(async ({ data }) => {
    const { data: page, error } = await createApiClient().users.get({ query: data })
    if (error) throw error
    return page
  })
