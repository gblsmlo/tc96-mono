import { z } from 'zod'

/**
 * Why a route with `{ permission }` answered 403, as a stable, machine-readable extension member of the Problem
 * Details (RFC 9457, section 3.2): a client branches on `reason`, never on the `detail` text.
 */
export const FORBIDDEN_REASONS = ['no-organization', 'missing-permission'] as const

export type ForbiddenReason = (typeof FORBIDDEN_REASONS)[number]

/**
 * The zod 4 schema of the 403 below, for a route that declares it (`response: { 403: forbiddenProblemSchema }`), so
 * the 403 reaches the route's type, the OpenAPI document and the Eden client.
 */
export const forbiddenProblemSchema = z.discriminatedUnion('reason', [
  z.object({
    type: z.literal('about:blank'),
    title: z.literal('Forbidden'),
    status: z.literal(403),
    reason: z.literal('no-organization'),
    detail: z.literal('No active organization'),
  }),
  z.object({
    type: z.literal('about:blank'),
    title: z.literal('Forbidden'),
    status: z.literal(403),
    reason: z.literal('missing-permission'),
    detail: z.templateLiteral(['Missing permission ', z.string(), ':', z.string()]),
  }),
])

export type ForbiddenProblem = z.infer<typeof forbiddenProblemSchema>

/**
 * The body a route with `{ permission }` answers to a signed-in caller who may not run it: RFC 9457 Problem Details
 * with `reason` and a fixed `detail` per cause. The caller has proved its session, so naming the cause tells it
 * nothing it could not learn: that it has no active organization, or which permission the route asks for.
 */
export const forbiddenProblem = (
  cause: { reason: 'no-organization' } | { reason: 'missing-permission'; permission: `${string}:${string}` },
): ForbiddenProblem =>
  cause.reason === 'no-organization'
    ? { type: 'about:blank', title: 'Forbidden', status: 403, reason: cause.reason, detail: 'No active organization' }
    : {
        type: 'about:blank',
        title: 'Forbidden',
        status: 403,
        reason: cause.reason,
        detail: `Missing permission ${cause.permission}`,
      }
