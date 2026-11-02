import { queryOptions } from '@tanstack/react-query'
import { unwrap } from '../../core'
import { listTagsFn } from './tags-functions'
import { tagsKeys } from './tags-keys'

/** The workspace's tag catalog. The default `staleTime` (30 s) applies; every catalog write marks it stale. */
export const tagsQueryOptions = () =>
  queryOptions({
    queryKey: tagsKeys.list(),
    queryFn: async () => unwrap(await listTagsFn()),
  })
