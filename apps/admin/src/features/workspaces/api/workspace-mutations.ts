import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { WorkspaceResponse } from '@tc96/workspaces/contract'
import type { RenameWorkspaceInput } from '@tc96/workspaces/contract/query'
import { unwrap } from '../../core'
import { renameWorkspaceFn } from './workspace-functions'
import { workspacesKeys } from './workspaces-keys'

export type RenameWorkspace = (input: RenameWorkspaceInput) => Promise<WorkspaceResponse>

/**
 * The rename write. The api answers the workspace in full, so it is written to the cache and the feature's keys are
 * marked stale without a second request (TSQ-MUT-07); the callback returns the invalidation (TSQ-MUT-02). The write
 * is a parameter so a test can replace the server function.
 */
export function useRenameWorkspace(
  rename: RenameWorkspace = async (data) => unwrap(await renameWorkspaceFn({ data })),
) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: rename,
    onSuccess: (workspace) => {
      queryClient.setQueryData(workspacesKeys.current(), workspace)
      return queryClient.invalidateQueries({ queryKey: workspacesKeys.all, refetchType: 'none' })
    },
  })
}
