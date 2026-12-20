import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import {
  addWorkspaceMember,
  createWorkspace,
  deleteWorkspace,
  listWorkspaces,
  removeWorkspaceMember,
  renameWorkspace,
} from './workspaces.server'

/** The name of a workspace: what the create and rename forms ask for. */
export const workspaceNameSchema = z.string().trim().min(2).max(80)

const storedId = z.string().regex(/^\d+$/)

const membership = z.strictObject({ teamId: storedId, userId: storedId })

export const listWorkspacesFn = createServerFn({ method: 'GET' }).handler(async () => listWorkspaces())

export const createWorkspaceFn = createServerFn({ method: 'POST' })
  .validator(z.strictObject({ name: workspaceNameSchema }))
  .handler(async ({ data }) => createWorkspace(data.name))

export const renameWorkspaceFn = createServerFn({ method: 'POST' })
  .validator(z.strictObject({ teamId: storedId, name: workspaceNameSchema }))
  .handler(async ({ data }) => renameWorkspace(data))

export const deleteWorkspaceFn = createServerFn({ method: 'POST' })
  .validator(z.strictObject({ teamId: storedId }))
  .handler(async ({ data }) => deleteWorkspace(data.teamId))

export const addWorkspaceMemberFn = createServerFn({ method: 'POST' })
  .validator(membership)
  .handler(async ({ data }) => addWorkspaceMember(data))

export const removeWorkspaceMemberFn = createServerFn({ method: 'POST' })
  .validator(membership)
  .handler(async ({ data }) => removeWorkspaceMember(data))
