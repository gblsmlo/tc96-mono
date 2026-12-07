import { listUsersQuery } from '@tc96/users/contract'
import type { z } from 'zod'

// Not `.strip()`: the contract's `.strict()` keeps an unknown parameter an error of the route, and its defaults
// already fill what the URL leaves out.
export const usersSearch = listUsersQuery
export type UsersSearch = z.infer<typeof usersSearch>
