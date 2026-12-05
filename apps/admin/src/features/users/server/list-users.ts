import { createServerFn } from '@tanstack/react-start'
import { listUsersQuery } from '@tc96/users/contract'
import { listUsers } from '../api/list-users'

/**
 * One page of users, for the `/users` route's loader. A server function is a public endpoint, so it validates its own
 * input with the package's `listUsersQuery`, the same schema the api validates with.
 */
export const listUsersFn = createServerFn({ method: 'GET' })
  .validator(listUsersQuery)
  .handler(async ({ data }) => listUsers(data))
