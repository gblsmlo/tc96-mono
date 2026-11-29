import { authPlugin } from '@tc96/auth-api'
import type { Auth } from '@tc96/auth-config'
import { getSessionUser, type UsersGateway } from '@tc96/users'
import { Elysia } from 'elysia'
import { sessionSecurity } from '../../utils/openapi'
import { problem, problemSchema } from '../../utils/problem'
import { UsersModel } from '../users'

/**
 * The signed-in user, read from the `users` table, not from the session: Better Auth answers its own
 * shape (a string id), and `UsersModel.user` decides what leaves, as on every other user route.
 */
export const meModule = (users: UsersGateway, auth: Auth) =>
  new Elysia({ detail: { tags: ['auth'], security: sessionSecurity } })
    .use(authPlugin(auth))
    .get(
      '/me',
      async ({ user, status }) =>
        (await getSessionUser(users, Number(user.id))) ?? status(401, problem(401, 'Unauthorized')),
      {
        auth: true,
        response: { 200: UsersModel.user, 401: problemSchema },
        detail: { summary: 'The signed-in user', operationId: 'getMe' },
      },
    )
