import { queryOptions } from '@tanstack/react-query'
import { listWorkspacesFn } from '../functions/workspaces.functions'

/** The workspaces read, shared by the route's loader and the route page. A mutation invalidates `all`. */
export const workspacesQueries = {
  all: ['workspaces'] as const,
  list: () => queryOptions({ queryKey: ['workspaces', 'list'], queryFn: () => listWorkspacesFn() }),
}
