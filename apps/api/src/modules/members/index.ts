import type { Auth } from '@tc96/auth'
import type { Database } from '@tc96/database'
import {
  archiveMember,
  listMembers,
  memberParams,
  memberResponse,
  memberRoleBody,
  unarchiveMember,
  updateMemberRole,
} from '@tc96/workspaces'
import { Elysia } from 'elysia'
import { z } from 'zod'
import { problem, problemSchema } from '../../utils/problem'
import { workspacePlugin } from '../../utils/workspace'

// Another workspace's member and an unknown id are the same answer (AC-13): one body, no id in it.
const notFound = () => problem(404, 'Member not found')
const forbidden = () => problem(403, 'Forbidden', { code: 'forbidden' })
const lastOwner = () => problem(409, 'A workspace keeps one active owner', { code: 'last-owner' })

const changeResponses = {
  200: memberResponse,
  401: problemSchema,
  403: problemSchema,
  404: problemSchema,
  409: problemSchema,
  422: problemSchema,
} as const

/**
 * Member management: owners and admins as the repository decides, every statement scoped to the session's
 * workspace. The repository answers a known failure as a value and each handler turns it into a status. There is
 * no delete route: a member is archived, never removed (AC-19).
 */
export const membersModule = (db: Database, auth: Auth) =>
  new Elysia({ prefix: '/members', detail: { tags: ['members'] } })
    .use(workspacePlugin(db, auth))
    .get('', ({ userId, organizationId }) => listMembers(db, { userId, organizationId }), {
      workspace: true,
      response: { 200: z.array(memberResponse), 401: problemSchema, 403: problemSchema },
      detail: { summary: 'The workspace members, archived included', operationId: 'listMembers' },
    })
    .patch(
      '/:id/role',
      async ({ userId, organizationId, params: { id }, body, status }) => {
        const outcome = await updateMemberRole(db, { userId, organizationId }, { memberId: id, role: body.role })
        if (outcome === 'forbidden') return status(403, forbidden())
        if (outcome === 'not-found') return status(404, notFound())
        if (outcome === 'last-owner') return status(409, lastOwner())
        return status(200, outcome)
      },
      {
        workspace: true,
        params: memberParams,
        body: memberRoleBody,
        response: changeResponses,
        detail: { summary: 'Change a member role', operationId: 'updateMemberRole' },
      },
    )
    .post(
      '/:id/archive',
      async ({ userId, organizationId, params: { id }, status }) => {
        const outcome = await archiveMember(db, { userId, organizationId }, { memberId: id })
        if (outcome === 'forbidden') return status(403, forbidden())
        if (outcome === 'not-found') return status(404, notFound())
        if (outcome === 'last-owner') return status(409, lastOwner())
        return status(200, outcome)
      },
      {
        workspace: true,
        params: memberParams,
        response: changeResponses,
        detail: { summary: 'Archive a member', operationId: 'archiveMember' },
      },
    )
    .post(
      '/:id/unarchive',
      async ({ userId, organizationId, params: { id }, status }) => {
        const outcome = await unarchiveMember(db, { userId, organizationId }, { memberId: id })
        if (outcome === 'forbidden') return status(403, forbidden())
        if (outcome === 'not-found') return status(404, notFound())
        if (outcome === 'last-owner') return status(409, lastOwner())
        return status(200, outcome)
      },
      {
        workspace: true,
        params: memberParams,
        response: changeResponses,
        detail: { summary: 'Unarchive a member', operationId: 'unarchiveMember' },
      },
    )
