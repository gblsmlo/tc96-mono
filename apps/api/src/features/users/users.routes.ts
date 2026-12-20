import { authPlugin, forbiddenProblemSchema } from '@tc96/auth-api'
import type { Auth } from '@tc96/auth-config'
import { CREATOR_ROLE, DEFAULT_ROLE } from '@tc96/auth-schemas/access'
import type { UsersUseCases } from '@tc96/users'
import { Elysia } from 'elysia'
import { z } from 'zod'
import { sessionSecurity } from '../../utils/openapi'
import { problem, problemSchema } from '../../utils/problem'
import { UsersModel } from './users.model'
import { usersProblem } from './users.refusals'

/**
 * The users controller: one Elysia instance with the routes, and nothing else. Each handler validates through the
 * model, calls a use-case the composition root built (`app.ts`) with what it destructured, and turns a refusal into a
 * status through `usersProblem` (`users.refusals.ts`). Every expected failure is returned with `status()`, so Eden
 * types it. The controller opens no transaction and knows no table: the use-cases open theirs through the gateway.
 *
 * - a member that is not found (`undefined`) answers 404, and `'email-taken'` 409.
 * - Every status a route answers is declared in `response`, or the OpenAPI spec omits it.
 * - Responses are validated against `UsersModel.user`, so only the fields of `userResponse` leave.
 *
 * Every route asks for a permission on the `user` resource (`{ permission: { resource: 'user', action } }`, AUTHZ-01),
 * which the owner and the admin roles hold and the member role does not: without a session it answers 401 Problem
 * Details, and without an active organization or with a role that lacks the action, 403 Problem Details (with its
 * `reason`), both before the input is validated. The paths carry `/users` themselves, with no module `prefix`, so
 * `authPlugin` keeps its single `/api/auth/*` route (a prefix would mount a second one under `/users`).
 *
 * Every route acts on the members of the session's active organization only (`organizationId` from the macro):
 *
 * - a user who is not a member answers 404, as one that does not exist, so its existence does not leak;
 * - `POST` creates the user and its membership with `DEFAULT_ROLE`, in one transaction;
 * - `DELETE` removes the membership, never the user (its identity, accounts, sessions and other memberships stay),
 *   and refuses the caller itself (409: leaving is Better Auth's `POST /api/auth/organization/leave`, which keeps its
 *   own last-owner rule; `removeMember` answers `'self'`); the owner rule and the self rule keep the last owner here;
 * - `PATCH` changes the member's name only, which every organization of that user shares: its body has no email
 *   (422 for one), since an operator who changed the shared email could take over the user's account in another
 *   organization through a password reset; only the person changes it, through Better Auth's verified `changeEmail`
 *   (AUTHZ-01, gap L3b, the owner's option: email leaves PATCH);
 * - only an owner changes or removes an owner (403 otherwise), Better Auth's rule for its own `remove-member`;
 * - `PATCH` and `DELETE` run in a transaction that locks the memberships they read, so the owner rule and the change
 *   see the same roles, and an actor removed in between gets 403.
 *
 * `test/users.test.ts` pins who may and who may not, across two organizations.
 */
export const usersRoutes = (users: UsersUseCases, auth: Auth) =>
  new Elysia({ detail: { tags: ['users'], security: sessionSecurity } })
    .use(authPlugin(auth))
    // The signed-in user, read from the `users` table, not from the session: Better Auth answers its own shape (a
    // string id), and `UsersModel.user` decides what leaves, as on every other user route.
    .get(
      '/me',
      async ({ user, status }) =>
        (await users.getSessionUser(Number(user.id))) ?? status(401, problem(401, 'Unauthorized')),
      {
        auth: true,
        response: { 200: UsersModel.user, 401: problemSchema },
        detail: { summary: 'The signed-in user', operationId: 'getMe', tags: ['auth'] },
      },
    )
    .post(
      '/users',
      async ({ body, organizationId, set, status }) => {
        const user = await users.createUser({ user: body, organizationId, role: DEFAULT_ROLE })
        if (user === 'email-taken') {
          const refused = usersProblem(user, { email: body.email })
          return status(refused.status, refused.body)
        }
        set.headers.location = `/users/${user.id}`
        return status(201, user)
      },
      {
        permission: { resource: 'user', action: 'create' },
        body: UsersModel.createBody,
        response: {
          201: UsersModel.user,
          400: problemSchema,
          401: problemSchema,
          403: forbiddenProblemSchema,
          409: problemSchema,
          422: problemSchema,
        },
        detail: { summary: 'Create a user, as a member of the active organization', operationId: 'createUser' },
      },
    )
    .get('/users', ({ query, organizationId }) => users.listUsers({ ...query, organizationId }), {
      permission: { resource: 'user', action: 'list' },
      query: UsersModel.listQuery,
      response: { 200: UsersModel.page, 401: problemSchema, 403: forbiddenProblemSchema, 422: problemSchema },
      detail: { summary: 'List the members of the active organization, paginated', operationId: 'listUsers' },
    })
    .get(
      '/users/:id',
      async ({ params: { id }, organizationId, status }) => {
        const user = await users.getUserById({ id, organizationId })
        if (user) return user
        const refused = usersProblem('not-found', { id })
        return status(refused.status, refused.body)
      },
      {
        permission: { resource: 'user', action: 'read' },
        params: UsersModel.params,
        response: {
          200: UsersModel.user,
          401: problemSchema,
          403: forbiddenProblemSchema,
          404: problemSchema,
          422: problemSchema,
        },
        detail: { summary: 'Get a member of the active organization by id', operationId: 'getUser' },
      },
    )
    .patch(
      '/users/:id',
      async ({ params: { id }, body, organizationId, user: actor, status }) => {
        const user = await users.updateUser({
          id,
          organizationId,
          actorId: Number(actor.id),
          ownerRole: CREATOR_ROLE,
          patch: body,
        })
        if (user === undefined) {
          const refused = usersProblem('not-found', { id })
          return status(refused.status, refused.body)
        }
        if (typeof user === 'string') {
          const refused = usersProblem(user, { id, action: 'update' })
          return status(refused.status, refused.body)
        }
        return user
      },
      {
        permission: { resource: 'user', action: 'update' },
        params: UsersModel.params,
        body: UsersModel.updateBody,
        response: {
          200: UsersModel.user,
          400: problemSchema,
          401: problemSchema,
          403: forbiddenProblemSchema,
          404: problemSchema,
          422: problemSchema,
        },
        detail: {
          summary: 'Change the name of a member of the active organization (never the email)',
          operationId: 'updateUser',
        },
      },
    )
    .delete(
      '/users/:id',
      async ({ params: { id }, organizationId, user, status }) => {
        const removed = await users.removeMember({
          userId: id,
          organizationId,
          actorId: Number(user.id),
          ownerRole: CREATOR_ROLE,
        })
        if (removed === 'removed') return status(204, undefined)
        const refused = usersProblem(removed, { id, action: 'delete' })
        return status(refused.status, refused.body)
      },
      {
        permission: { resource: 'user', action: 'delete' },
        params: UsersModel.params,
        response: {
          204: z.undefined(),
          401: problemSchema,
          403: forbiddenProblemSchema,
          404: problemSchema,
          409: problemSchema,
          422: problemSchema,
        },
        detail: {
          summary: 'Remove a member from the active organization (the user itself stays)',
          operationId: 'removeUserFromOrganization',
        },
      },
    )
