import { listUsersQuery, userIdParams, userPage, userResponse } from '@tc96/users/contract'
import { userFieldRules } from '@tc96/users/contract/query'
import { z } from 'zod'

// The e-mail is read-only here (AC-49): the key is not in the body, and `.strict()` refuses it.
const updateBody = z
  .object({ name: userFieldRules.name })
  .strict()
  .refine((body) => Object.keys(body).length > 0, { message: 'Send at least one field' })

/**
 * The model of the users module, in the role Elysia gives `model.ts`: the schemas the controller
 * validates with. They all come from the users package, which derives them from the table
 * (DRZ-ZOD-01), so the contract has one version only (MONO-04). `params` too: the admin's server
 * function validates the same id.
 */
export const UsersModel = {
  updateBody,
  listQuery: listUsersQuery,
  params: userIdParams,
  user: userResponse,
  page: userPage,
} as const
