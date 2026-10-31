import type { Auth } from '@tc96/auth'
import type { Database } from '@tc96/database'
import { Elysia } from 'elysia'
import { problem, problemSchema } from '../../utils/problem'
import { workspacePlugin } from '../../utils/workspace'
import { UsersModel } from './model'
import { getWorkspaceUser, listWorkspaceUsers, updateOwnUser } from './service'

// Neither body carries the id or the email of the request: an answer never echoes what was asked.
const notFound = () => problem(404, 'User not found')
const emailTaken = () => problem(409, 'Email already in use', { code: 'email-taken' })

/**
 * The users controller. Every route is guarded by the `workspace` macro (deny by default, OWASP ASVS 4.1.5 and
 * 4.2.1): a read answers only the members of the caller's workspace, and a write only the caller's own user.
 *
 * - `undefined` from the service becomes a 404, `'email-taken'` a 409.
 * - No `POST`: Better Auth creates every user, on `/api/auth/sign-up/email`, with an account.
 * - No `DELETE`: removing a user would delete its memberships, and a member is archived, never deleted (AC-19).
 * - Every status a route answers is declared in `response`, or the OpenAPI spec omits it.
 * - Responses are validated against `UsersModel.user`, so only the fields of `userResponse` leave.
 */
export const usersModule = (db: Database, auth: Auth) =>
  new Elysia({ prefix: '/users', detail: { tags: ['users'] } })
    .use(workspacePlugin(db, auth))
    .get('', ({ query, userId, organizationId }) => listWorkspaceUsers(db, { userId, organizationId }, query), {
      workspace: true,
      query: UsersModel.listQuery,
      response: { 200: UsersModel.page, 401: problemSchema, 403: problemSchema, 422: problemSchema },
      detail: { summary: 'List the users of the workspace, paginated', operationId: 'listUsers' },
    })
    .get(
      '/:id',
      async ({ params: { id }, userId, organizationId, status }) =>
        (await getWorkspaceUser(db, { userId, organizationId }, id)) ?? status(404, notFound()),
      {
        workspace: true,
        params: UsersModel.params,
        response: {
          200: UsersModel.user,
          401: problemSchema,
          403: problemSchema,
          404: problemSchema,
          422: problemSchema,
        },
        detail: { summary: 'Get a user of the workspace by id', operationId: 'getUser' },
      },
    )
    .patch(
      '/:id',
      async ({ params: { id }, body, userId, organizationId, status }) => {
        const user = await updateOwnUser(db, { userId, organizationId }, { id, patch: body })
        if (user === 'email-taken') return status(409, emailTaken())
        return user ?? status(404, notFound())
      },
      {
        workspace: true,
        params: UsersModel.params,
        body: UsersModel.updateBody,
        response: {
          200: UsersModel.user,
          400: problemSchema,
          401: problemSchema,
          403: problemSchema,
          404: problemSchema,
          409: problemSchema,
          422: problemSchema,
        },
        detail: { summary: 'Change some fields of the caller own user', operationId: 'updateUser' },
      },
    )
