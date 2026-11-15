import { proxyAuthRequest } from '@tc96/auth-actions/server'
import { serverEnv } from '../../../server/env'
import { UpstreamError, upstreamFetch } from './upstream'

const PROBLEM = { 'content-type': 'application/problem+json' }

const problem = (status: number, title: string, detail?: string) =>
  Response.json({ type: 'about:blank', title, status, ...(detail && { detail }) }, { status, headers: PROBLEM })

/**
 * The server handler of the admin's `/api/auth/*` route: forwards the request to the api's Better Auth, so its
 * `Set-Cookie` lands on the admin's own origin and the api URL never reaches the browser.
 *
 * - The call to the api has a timeout (`UPSTREAM_TIMEOUT_MS`). Only that call's own failure is mapped: 504 Problem
 *   Details past the timeout, 502 when the api cannot be reached. Any other error (an unreadable body, a
 *   misconfigured `API_URL`) propagates, as the bug it is.
 * - A `HEAD` goes to the api as a `GET` (Better Auth serves its reads on `GET` only) and answers its status and
 *   headers without the body.
 */
export async function proxyToApi({ request }: { request: Request }): Promise<Response> {
  const { API_URL } = serverEnv()
  const head = request.method === 'HEAD'
  try {
    const response = await proxyAuthRequest(head ? new Request(request, { method: 'GET' }) : request, API_URL, {
      fetch: upstreamFetch(),
    })
    return head ? new Response(null, { status: response.status, headers: response.headers }) : response
  } catch (error) {
    if (!(error instanceof UpstreamError)) throw error
    return error.timedOut
      ? problem(504, 'Gateway Timeout', 'The api did not answer in time.')
      : problem(502, 'Bad Gateway', 'The api could not be reached.')
  }
}

/** Any method but GET, HEAD and POST: 405 with `Allow`, as RFC 9110 asks. */
export function methodNotAllowed(): Response {
  const response = problem(405, 'Method Not Allowed')
  response.headers.set('allow', 'GET, HEAD, POST')
  return response
}

/**
 * The handlers of `routes/api/auth/$.ts`: Better Auth's routes are `GET` (session read) and `POST` (sign-out); `HEAD`
 * is a `GET` without the body.
 */
export const authProxyHandlers = { GET: proxyToApi, HEAD: proxyToApi, POST: proxyToApi, ANY: methodNotAllowed }
