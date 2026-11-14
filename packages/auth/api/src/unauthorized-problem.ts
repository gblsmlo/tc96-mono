import { z } from 'zod'

/** The media type of an RFC 9457 Problem Details body. */
export const PROBLEM_CONTENT_TYPE = 'application/problem+json'

/**
 * The zod 4 schema of the 401 below, for a route that declares it (`response: { 401: unauthorizedProblemSchema }`),
 * so the 401 reaches the route's type, the OpenAPI document and the Eden client.
 */
export const unauthorizedProblemSchema = z.object({
  type: z.literal('about:blank'),
  title: z.literal('Unauthorized'),
  status: z.literal(401),
})

/**
 * The body a route with `{ auth: true }` answers without a valid session: RFC 9457 Problem Details with no `detail`,
 * so nothing about the request (which cookie, why it failed) leaks to the caller.
 */
export const unauthorizedProblem = (): z.infer<typeof unauthorizedProblemSchema> => ({
  type: 'about:blank',
  title: 'Unauthorized',
  status: 401,
})
