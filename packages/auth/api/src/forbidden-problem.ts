import { z } from 'zod'

/** Why a route with `{ permission }` answered 403: the session has no active organization, or its role lacks the grant. */
const forbiddenDetailSchema = z.union([
  z.literal('No active organization'),
  z.templateLiteral(['Missing permission ', z.string(), ':', z.string()]),
])

/**
 * The zod 4 schema of the 403 below, for a route that declares it (`response: { 403: forbiddenProblemSchema }`), so
 * the 403 reaches the route's type, the OpenAPI document and the Eden client.
 */
export const forbiddenProblemSchema = z.object({
  type: z.literal('about:blank'),
  title: z.literal('Forbidden'),
  status: z.literal(403),
  detail: forbiddenDetailSchema,
})

export type ForbiddenProblem = z.infer<typeof forbiddenProblemSchema>

/**
 * The body a route with `{ permission }` answers to a signed-in caller who may not run it: RFC 9457 Problem Details
 * with a fixed `detail` per cause. The caller has proved its session, so naming the cause tells it nothing it could
 * not learn: that it has no active organization, or which permission the route asks for.
 */
export const forbiddenProblem = (detail: ForbiddenProblem['detail']): ForbiddenProblem => ({
  type: 'about:blank',
  title: 'Forbidden',
  status: 403,
  detail,
})
