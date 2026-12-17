import { FORBIDDEN_ORIGIN_CODE } from '@tc96/auth-schemas/errors'
import { Elysia } from 'elysia'
import { z } from 'zod'
import { PROBLEM_CONTENT_TYPE } from './unauthorized-problem'

/** The origins the api answers with credentials: the web's and the admin's, each an exact origin, never a pattern. */
export type CrossOriginPolicyOptions = { allowedOrigins: readonly string[] }

/** The zod 4 schema of the 403 below, for a route or a client that reads it. */
export const forbiddenOriginProblemSchema = z.object({
  type: z.literal('about:blank'),
  title: z.literal('Forbidden'),
  status: z.literal(403),
  code: z.literal(FORBIDDEN_ORIGIN_CODE),
  detail: z.literal('Origin not allowed'),
})

export type ForbiddenOriginProblem = z.infer<typeof forbiddenOriginProblemSchema>

/**
 * The body of a mutation refused for its `Origin`: RFC 9457 Problem Details with `code` `FORBIDDEN_ORIGIN`, the field
 * the Better Auth client reads, so the web shows the pt-BR message of a refused origin.
 */
export const forbiddenOriginProblem = (): ForbiddenOriginProblem => ({
  type: 'about:blank',
  title: 'Forbidden',
  status: 403,
  code: FORBIDDEN_ORIGIN_CODE,
  detail: 'Origin not allowed',
})

const READ_METHODS: ReadonlySet<string> = new Set(['GET', 'HEAD', 'OPTIONS'])
const PREFLIGHT_METHODS = 'GET, HEAD, POST, PUT, PATCH, DELETE'
const PREFLIGHT_MAX_AGE_SECONDS = '600'

const assertExactOrigin = (origin: string) => {
  let parsed: URL
  try {
    parsed = new URL(origin)
  } catch {
    throw new Error(`crossOriginPolicy: ${JSON.stringify(origin)} is not an origin`)
  }
  if (!/^https?:$/.test(parsed.protocol) || parsed.origin !== origin)
    throw new Error(`crossOriginPolicy: ${JSON.stringify(origin)} is not an http(s) origin (try ${parsed.origin})`)
}

/**
 * Who may talk to the api from a browser, decided before routing, so every route has it, the ones added later and
 * Better Auth's `/api/auth/*` included, whatever `NODE_ENV` says:
 *
 * - an `Origin` in `allowedOrigins` gets CORS with credentials for that origin, and a preflight from it the methods
 *   and headers it asked for;
 * - any other `Origin` (another host, port or scheme, or `null`) gets no CORS header at all, so the browser hides the
 *   answer; and a request that is not a read (anything but `GET`, `HEAD` and `OPTIONS`) is refused with 403
 *   `FORBIDDEN_ORIGIN` before its body is read, its session checked or its handler run;
 * - a request without `Origin` passes untouched. Browsers send `Origin` on every request that is not a `GET` or a
 *   `HEAD` (`null` when they hide it, which is refused), so it never comes from a page: it comes from a server, such
 *   as the admin's server functions, which forward the visitor's cookie to the api.
 *
 * Refuses at construction an entry that is not an exact http(s) origin (a path, a trailing slash, `*`): it could
 * never match a browser's `Origin`, or would match too much.
 */
export const crossOriginPolicy = ({ allowedOrigins }: CrossOriginPolicyOptions) => {
  for (const origin of allowedOrigins) assertExactOrigin(origin)
  const allowed: ReadonlySet<string> = new Set(allowedOrigins)
  const preflightAnswer = () => new Response(null, { status: 204 })

  return new Elysia({ name: 'cross-origin-policy', seed: [...allowed] })
    .onRequest(({ request, set }) => {
      // The answer depends on `Origin`, so no cache may hand one origin's answer to another.
      set.headers.vary = 'Origin'
      const origin = request.headers.get('origin')
      const isAllowed = origin !== null && allowed.has(origin)
      if (isAllowed) {
        set.headers['access-control-allow-origin'] = origin
        set.headers['access-control-allow-credentials'] = 'true'
      }
      // Every preflight is answered here, before routing: a route such as `ALL /api/auth/*` would otherwise take it.
      if (request.method === 'OPTIONS') {
        if (isAllowed && request.headers.has('access-control-request-method')) {
          set.headers['access-control-allow-methods'] = PREFLIGHT_METHODS
          const asked = request.headers.get('access-control-request-headers')
          if (asked) set.headers['access-control-allow-headers'] = asked
          set.headers['access-control-max-age'] = PREFLIGHT_MAX_AGE_SECONDS
        }
        return preflightAnswer()
      }
      if (origin === null || isAllowed || READ_METHODS.has(request.method)) return
      set.status = 403
      set.headers['content-type'] = PROBLEM_CONTENT_TYPE
      return forbiddenOriginProblem()
    })
    .options('/', preflightAnswer, { detail: { hide: true } })
    .options('/*', preflightAnswer, { detail: { hide: true } })
}
