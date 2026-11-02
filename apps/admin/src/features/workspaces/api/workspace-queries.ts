import { queryOptions } from '@tanstack/react-query'
import { unwrap } from '../../core'
import { listMembersFn } from './members-functions'
import { membersKeys } from './members-keys'
import { getWorkspaceFn } from './workspace-functions'
import { workspacesKeys } from './workspaces-keys'

/** The caller's workspace. Absent is `null`, which the route turns into its not-found surface (TSQ-BASE-04). */
export const workspaceQueryOptions = () =>
  queryOptions({
    queryKey: workspacesKeys.current(),
    queryFn: async () => unwrap(await getWorkspaceFn()),
  })

/** The workspace's members, archived included. The default `staleTime` (30 s) applies; every member write marks it. */
export const membersQueryOptions = () =>
  queryOptions({
    queryKey: membersKeys.list(),
    queryFn: async () => unwrap(await listMembersFn()),
  })
