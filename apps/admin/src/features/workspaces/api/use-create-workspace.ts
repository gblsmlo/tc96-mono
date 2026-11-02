import { useMutation } from '@tanstack/react-query'
import type { WorkspaceResponse } from '@tc96/workspaces/contract'
import type { CreateWorkspaceInput } from '@tc96/workspaces/contract/query'
import { unwrap } from '../../core'
import { createWorkspaceFn } from './create-workspace'

type CreateWorkspace = (input: CreateWorkspaceInput) => Promise<WorkspaceResponse>

/**
 * The create-workspace write. It throws an `ApiProblemError` carrying the api's problem, so the form can put a 409
 * or a 422 on the field it names. No query holds the workspace (the guard reads it from the session on each
 * navigation), so there is nothing to invalidate.
 */
export function useCreateWorkspace(
  create: CreateWorkspace = async (data) => unwrap(await createWorkspaceFn({ data })),
) {
  return useMutation({ mutationFn: create })
}
