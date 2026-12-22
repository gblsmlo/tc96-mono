import { createUserBody, listUsersQuery, updateUserBody, userPage, userResponse } from '@tc96/users/contract'
import { z } from 'zod'

/**
 * The model of the users module, in the role Elysia gives a model file: the schemas the controller
 * validates with. The shapes of a user come from the users package, which derives them from the
 * table (DRZ-ZOD-01), so the contract has one version only (MONO-04).
 *
 * `params` is the one schema written here: the path parameter is a concern of this HTTP door
 * only, not of the package.
 */
export const UsersModel = {
  createBody: createUserBody,
  updateBody: updateUserBody,
  listQuery: listUsersQuery,
  params: z.object({ id: z.coerce.number().int().positive() }),
  user: userResponse,
  page: userPage,
} as const
