import { queryOptions } from '@tanstack/react-query'
import type { ListUsersQuery } from '@tc96/users/contract'
import { getUserFn, listUsersFn } from '../functions/users.functions'

/**
 * The users reads, one key and one server function each, shared by the route's loader (which fills the cache) and the
 * route page (which reads it). A mutation invalidates `all`.
 */
export const usersQueries = {
  all: ['users'] as const,
  list: (search: ListUsersQuery) =>
    queryOptions({ queryKey: ['users', 'list', search], queryFn: () => listUsersFn({ data: search }) }),
  detail: (id: number) =>
    queryOptions({ queryKey: ['users', 'detail', id], queryFn: () => getUserFn({ data: { id } }) }),
}
