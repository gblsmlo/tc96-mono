import { queryOptions } from '@tanstack/react-query'
import { listPlatformUsersFn } from '../functions/platform.functions'

/** The platform read, shared by the route's loader and the route page. A mutation invalidates `all`. */
export const platformQueries = {
  all: ['platform'] as const,
  users: () => queryOptions({ queryKey: ['platform', 'users'], queryFn: () => listPlatformUsersFn() }),
}
