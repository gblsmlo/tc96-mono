import { authPlugin, forbiddenProblem, forbiddenProblemSchema } from '@tc96/auth-api'
import type { Auth } from '@tc96/auth-config'
import { CREATOR_ROLE, DEFAULT_ROLE } from '@tc96/auth-schemas/access'
import { createUser, getUserById, listUsers, removeMember, updateUser, type UsersGateway } from '@tc96/users'
import { Elysia } from 'elysia'
import { z } from 'zod'
import { sessionSecurity } from '../../utils/openapi'
import { problem, problemSchema } from '../../utils/problem'
import { UsersModel } from './model'

export { UsersModel } from './model'

const notFound = (id: number) => problem(404, 'User not found', { detail: `No user with id ${id}` })
const emailTaken = (email?: string) => problem(409, 'Email already in use', { detail: email })
const lastOwner = (id: number) =>
  problem(409, 'Last owner', {
    detail: `User ${id} is the only owner of the organization; make another member owner first`,
  })
// Better Auth's rule for its own remove-member: only an owner acts on an owner. The caller holds `user:<action>`,
// just not on this member, so the 403 names the action on an owner.
const onlyAnOwner = (action: 'update' | 'delete') =>
  forbiddenProblem({ reason: 'missing-permission', permission: `user:${action} on an owner` })
// The actor left the organization between the permission check and the locked read: its role grants nothing there.
const noLongerAMember = (action: 'update' | 'delete') =>
  forbiddenProblem({ reason: 'missing-permission', permission: `user:${action}` })
const removingSelf = () =>
  problem(409, 'Cannot remove yourself', {
    detail: 'Leave the organization through POST /api/auth/organization/leave instead',
  })

/**
 * The users controller: one Elysia instance with the routes, and nothing else. Each handler validates through the
 * model, calls a use-case of `@tc96/users` with the gateway the composition root built (`app.ts`, ADR-0011) and what
 * it destructured, and turns the answer into a status. Every expected failure is returned with `status()`, so Eden
 * types it. The controller opens no transaction and knows no table: the use-cases open theirs through the gateway.
 *
 * - `undefined` from a use-case becomes a 404 (and from `createUser`, a 409: the email is in use).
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
 *   own last-owner rule); the 409 for the last owner is kept for direct callers of `removeMember`, since the owner
 *   rule and the self rule already keep the last owner here;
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
export const usersModule = (users: UsersGateway, auth: Auth) =>
  new Elysia({ detail: { tags: ['users'], security: sessionSecurity } })
    .use(authPlugin(auth))
    .post(
      '/users',
      async ({ body, organizationId, set, status }) => {
        const user = await createUser(users, { user: body, organizationId, role: DEFAULT_ROLE })
        if (!user) return status(409, emailTaken(body.email))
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
    .get('/users', ({ query, organizationId }) => listUsers(users, { ...query, organizationId }), {
      permission: { resource: 'user', action: 'list' },
      query: UsersModel.listQuery,
      response: { 200: UsersModel.page, 401: problemSchema, 403: forbiddenProblemSchema, 422: problemSchema },
      detail: { summary: 'List the members of the active organization, paginated', operationId: 'listUsers' },
    })
    .get(
      '/users/:id',
      async ({ params: { id }, organizationId, status }) =>
        (await getUserById(users, { id, organizationId })) ?? status(404, notFound(id)),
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
        const user = await updateUser(users, {
          id,
          organizationId,
          actorId: Number(actor.id),
          ownerRole: CREATOR_ROLE,
          patch: body,
        })
        if (user === 'actor-not-member') return status(403, noLongerAMember('update'))
        if (user === 'owner-only') return status(403, onlyAnOwner('update'))
        return user ?? status(404, notFound(id))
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
        if (id === Number(user.id)) return status(409, removingSelf())
        const removed = await removeMember(users, {
          userId: id,
          organizationId,
          actorId: Number(user.id),
          ownerRole: CREATOR_ROLE,
        })
        if (removed === 'not-member') return status(404, notFound(id))
        if (removed === 'actor-not-member') return status(403, noLongerAMember('delete'))
        if (removed === 'owner-only') return status(403, onlyAnOwner('delete'))
        if (removed === 'last-owner') return status(409, lastOwner(id))
        return status(204, undefined)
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
