import { createServerFn } from '@tanstack/react-start'
import { userIdParams } from '@tc96/users/contract/query'
import { createApiClient } from './api-client'

/**
 * One user, read from the api: the user, or `null` when the api answers 404, which the route
 * turns into its not-found screen. Any other failure is thrown, for the route's error screen. The
 * id is checked with the package's `userIdParams`, the same schema the api validates with.
 */
export const getUserFn = createServerFn({ method: 'GET' })
  .validator(userIdParams)
  .handler(async ({ data }) => {
    const { data: user, error } = await createApiClient().users({ id: data.id }).get()
    if (error?.status === 404) return null
    if (error) throw error
    return user
  })
