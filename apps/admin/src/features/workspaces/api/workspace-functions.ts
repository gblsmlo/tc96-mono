import { createServerFn } from '@tanstack/react-start'
import { getRequestHeader } from '@tanstack/react-start/server'
import type { WorkspaceResponse } from '@tc96/workspaces/contract'
import { renameWorkspaceInput } from '@tc96/workspaces/contract/query'
import { type Settled, settle } from '../../core'
import { createApiClient, serverEnv } from '../../core/server'

// The workspace's server functions: the admin's only door to the api for the workspace's settings (ADR-0005 §5).
// Each validates its own input with the contract's table-free schemas (ADR-0006). The barrel exports none of them.

const client = () => createApiClient(getRequestHeader('cookie'), serverEnv().API_URL)

/** The caller's workspace, from the session; `null` when the access decision is not `ready`. */
export const getWorkspaceFn = createServerFn({ method: 'GET' }).handler(
  async (): Promise<Settled<WorkspaceResponse | null>> => {
    const result = settle(await client().workspaces.current.get())
    if (!result.ok) return result
    return { ok: true, data: result.data.status === 'ready' ? result.data.workspace : null }
  },
)

/** Renames the workspace; the slug is fixed at creation, so the input has no key for it (AC-15). */
export const renameWorkspaceFn = createServerFn({ method: 'POST' })
  .validator(renameWorkspaceInput)
  .handler(async ({ data }): Promise<Settled<WorkspaceResponse>> =>
    settle(await client().workspaces.current.patch(data)),
  )
