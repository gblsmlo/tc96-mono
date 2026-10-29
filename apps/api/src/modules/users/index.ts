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
 */
export const usersModule = (db: Database) =>
  new Elysia({ prefix: '/users', detail: { tags: ['users'] } })
    .post(
      '',
      async ({ body, set, status }) => {
        const user = await createUser(db, body)
        if (!user) return status(409, emailTaken(body.email))
        set.headers.location = `/users/${user.id}`
        return status(201, user)
      },
      {
        body: UsersModel.createBody,
        response: { 201: UsersModel.user, 400: problemSchema, 409: problemSchema, 422: problemSchema },
        detail: { summary: 'Create a user', operationId: 'createUser' },
      },
    )
    .get('', ({ query }) => listUsers(db, query), {
      query: UsersModel.listQuery,
      response: { 200: UsersModel.page, 422: problemSchema },
      detail: { summary: 'List users, paginated', operationId: 'listUsers' },
    })
    .get('/:id', async ({ params: { id }, status }) => (await getUserById(db, id)) ?? status(404, notFound(id)), {
      params: UsersModel.params,
      response: { 200: UsersModel.user, 404: problemSchema, 422: problemSchema },
      detail: { summary: 'Get a user by id', operationId: 'getUser' },
    })
    .patch(
      '/:id',
      async ({ params: { id }, body, status }) => {
        const user = await updateUser(db, { id, patch: body })
        if (user === 'email-taken') return status(409, emailTaken(body.email))
        return user ?? status(404, notFound(id))
      },
      {
        params: UsersModel.params,
        body: UsersModel.updateBody,
        response: {
          200: UsersModel.user,
          400: problemSchema,
          404: problemSchema,
          409: problemSchema,
          422: problemSchema,
        },
        detail: { summary: 'Change some fields of a user', operationId: 'updateUser' },
      },
    )
    .delete(
      '/:id',
      async ({ params: { id }, status }) => {
        if (!(await deleteUser(db, id))) return status(404, notFound(id))
        return status(204, undefined)
      },
      {
        params: UsersModel.params,
        response: { 204: z.undefined(), 404: problemSchema, 422: problemSchema },
        detail: { summary: 'Delete a user', operationId: 'deleteUser' },
      },
    )
