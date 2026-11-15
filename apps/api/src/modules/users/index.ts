import { authPlugin } from '@tc96/auth-api'
import type { Auth } from '@tc96/auth-config'
import { Elysia } from 'elysia'
import { z } from 'zod'
import type { Database } from '@tc96/database'
import { problem, problemSchema } from '../../utils/problem'
import { UsersModel } from './model'
import { createUser, deleteUser, getUserById, listUsers, updateUser } from './service'

const notFound = (id: number) => problem(404, 'User not found', { detail: `No user with id ${id}` })
const emailTaken = (email?: string) => problem(409, 'Email already in use', { detail: email })

/**
 * The users controller: one Elysia instance with the routes, and nothing else. Each handler
 * validates through the model, calls the service with what it destructured, and turns the answer
 * into a status. Every expected failure is returned with `status()`, so Eden types it.
 *
 * - `undefined` from the service becomes a 404, `'email-taken'` a 409.
 * - Every status a route answers is declared in `response`, or the OpenAPI spec omits it.
 * - Responses are validated against `UsersModel.user`, so only the fields of `userResponse` leave.
 *
 * Every route asks for a permission on the `user` resource (`{ permission: { resource: 'user', action } }`, AUTHZ-01),
 * which `owner` and `admin` hold and `member` does not: without a session it answers 401 Problem Details, and without
 * an active organization or with a role that lacks the action, 403 Problem Details, both before the input is
 * validated. The paths carry `/users` themselves, with no module `prefix`, so `authPlugin` keeps its single
 * `/api/auth/*` route (a prefix would mount a second one under `/users`).
 *
 * `users` is identity across tenants: the permission is checked against the role in the session's active
 * organization, yet the routes act on every user, not only the members of that organization (AUTHZ-01, gap L3).
 * `test/users.test.ts` pins who may and who may not.
 */
export const usersModule = (db: Database, auth: Auth) =>
  new Elysia({ detail: { tags: ['users'] } })
    .use(authPlugin(auth))
    .post(
      '/users',
      async ({ body, set, status }) => {
        const user = await createUser(db, body)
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
          403: problemSchema,
          409: problemSchema,
          422: problemSchema,
        },
        detail: { summary: 'Create a user', operationId: 'createUser' },
      },
    )
    .get('/users', ({ query }) => listUsers(db, query), {
      permission: { resource: 'user', action: 'list' },
      query: UsersModel.listQuery,
      response: { 200: UsersModel.page, 401: problemSchema, 403: problemSchema, 422: problemSchema },
      detail: { summary: 'List users, paginated', operationId: 'listUsers' },
    })
    .get('/users/:id', async ({ params: { id }, status }) => (await getUserById(db, id)) ?? status(404, notFound(id)), {
      permission: { resource: 'user', action: 'read' },
      params: UsersModel.params,
      response: {
        200: UsersModel.user,
        401: problemSchema,
        403: problemSchema,
        404: problemSchema,
        422: problemSchema,
      },
      detail: { summary: 'Get a user by id', operationId: 'getUser' },
    })
    .patch(
      '/users/:id',
      async ({ params: { id }, body, status }) => {
        const user = await updateUser(db, { id, patch: body })
        if (user === 'email-taken') return status(409, emailTaken(body.email))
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
          403: problemSchema,
          404: problemSchema,
          409: problemSchema,
          422: problemSchema,
        },
        detail: { summary: 'Change some fields of a user', operationId: 'updateUser' },
      },
    )
    .delete(
      '/users/:id',
      async ({ params: { id }, status }) => {
        if (!(await deleteUser(db, id))) return status(404, notFound(id))
        return status(204, undefined)
      },
      {
        permission: { resource: 'user', action: 'delete' },
        params: UsersModel.params,
        response: {
          204: z.undefined(),
          401: problemSchema,
          403: problemSchema,
          404: problemSchema,
          422: problemSchema,
        },
        detail: { summary: 'Delete a user', operationId: 'deleteUser' },
      },
    )
