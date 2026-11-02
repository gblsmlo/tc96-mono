import { createServerFn } from '@tanstack/react-start'
import { getRequestHeader } from '@tanstack/react-start/server'
import type { WorkspaceResponse } from '@tc96/workspaces/contract'
import { createWorkspaceInput } from '@tc96/workspaces/contract/query'
import { type Settled, settle } from '../../core'
import { createApiClient, serverEnv } from '../../core/server'

/**
 * Creates the caller's workspace. The write schema is the contract's table-free one (ADR-0006); the api stays the
 * authority and answers 409 for a taken slug or a user that already has a workspace. The problem travels as data
 * so `status` and `errors` reach the form intact.
 */
export const createWorkspaceFn = createServerFn({ method: 'POST' })
  .validator(createWorkspaceInput)
  .handler(async ({ data }): Promise<Settled<WorkspaceResponse>> => {
    const api = createApiClient(getRequestHeader('cookie'), serverEnv().API_URL)
    return settle(await api.workspaces.post(data))
  })
