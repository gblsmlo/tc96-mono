import type { Auth } from '@tc96/auth'
import type { Database } from '@tc96/database'
import {
  createWorkspace,
  createWorkspaceBody,
  renameWorkspace,
  renameWorkspaceBody,
  workspaceAccess,
  workspaceResponse,
} from '@tc96/workspaces'
import { Elysia } from 'elysia'
import { problem, problemSchema } from '../../utils/problem'
import { accessOf, workspacePlugin } from '../../utils/workspace'

/**
 * The workspace of the caller: its access decision, its creation (once per account) and its rename. The slug
 * is chosen at creation and never changes, and no route here takes one to select a workspace (ADR-0001 §5).
 */
export const workspacesModule = (db: Database, auth: Auth) =>
  new Elysia({ prefix: '/workspaces', detail: { tags: ['workspaces'] } })
    .use(workspacePlugin(db, auth))
    .get('/current', async ({ user, session, status }) => status(200, await accessOf(db, { user, session })), {
      auth: true,
      response: { 200: workspaceAccess, 401: problemSchema },
      detail: { summary: 'The access decision for the signed-in user', operationId: 'getWorkspaceAccess' },
    })
    .post(
      '',
      async ({ user, body, set, status }) => {
        const created = await createWorkspace(db, { userId: Number(user.id), ...body })
        if (created === 'slug-taken')
          return status(
            409,
            problem(409, 'Address already in use', {
              code: 'slug-taken',
              errors: [{ path: ['slug'], message: 'This address is already taken' }],
            }),
          )
        if (created === 'already-has-workspace')
          return status(409, problem(409, 'Account already has a workspace', { code: 'already-has-workspace' }))
        set.headers.location = '/workspaces/current'
        return status(201, created)
      },
      {
        auth: true,
        body: createWorkspaceBody,
        response: { 201: workspaceResponse, 401: problemSchema, 409: problemSchema, 422: problemSchema },
        detail: { summary: 'Create the account workspace', operationId: 'createWorkspace' },
      },
    )
    .patch(
      '/current',
      async ({ userId, organizationId, body, status }) => {
        const renamed = await renameWorkspace(db, { userId, organizationId }, body)
        if (renamed === 'forbidden') return status(403, problem(403, 'Forbidden', { code: 'forbidden' }))
        if (renamed === 'not-found') return status(404, problem(404, 'Workspace not found'))
        return status(200, renamed)
      },
      {
        workspace: true,
        body: renameWorkspaceBody,
        response: {
          200: workspaceResponse,
          401: problemSchema,
          403: problemSchema,
          404: problemSchema,
          422: problemSchema,
        },
        detail: { summary: 'Rename the workspace', operationId: 'renameWorkspace' },
      },
    )
