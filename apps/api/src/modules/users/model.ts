import { listUsersQuery, updateUserBody, userIdParams, userPage, userResponse } from '@tc96/users/contract'

/**
 * The model of the users module, in the role Elysia gives `model.ts`: the schemas the controller
 * validates with. They all come from the users package, which derives them from the table
 * (DRZ-ZOD-01), so the contract has one version only (MONO-04). `params` too: the admin's server
 * function validates the same id.
 */
export const UsersModel = {
  updateBody: updateUserBody,
  listQuery: listUsersQuery,
  params: userIdParams,
  user: userResponse,
  page: userPage,
} as const
