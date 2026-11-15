import { proxyAuthRequest } from '@tc96/auth-actions/server'
import { serverEnv } from '../../../server/env'

const PROBLEM = { 'content-type': 'application/problem+json' }

/**
 * The server handler of the admin's `/api/auth/*` route: forwards the request to the api's Better Auth, so its
 * `Set-Cookie` lands on the admin's own origin and the api URL never reaches the browser. When the api cannot be
 * reached (fetch rejects with a `TypeError`), it answers 502 Problem Details instead of an unhandled 500.
 */
export async function proxyToApi({ request }: { request: Request }): Promise<Response> {
  const { API_URL } = serverEnv()
  try {
    return await proxyAuthRequest(request, API_URL)
  } catch (error) {
    // fetch rejects with a TypeError when the api is unreachable; anything else (a misconfigured API_URL) is a bug.
    if (!(error instanceof TypeError)) throw error
    return Response.json(
      { type: 'about:blank', title: 'Bad Gateway', status: 502, detail: 'The api could not be reached.' },
      { status: 502, headers: PROBLEM },
    )
  }
}

/** Any method but GET (HEAD falls back to it) and POST: 405 with `Allow`, as RFC 9110 asks. */
export function methodNotAllowed(): Response {
  return Response.json(
    { type: 'about:blank', title: 'Method Not Allowed', status: 405 },
    { status: 405, headers: { ...PROBLEM, allow: 'GET, HEAD, POST' } },
  )
}

/** The handlers of `routes/api/auth/$.ts`: Better Auth's routes are `GET` (session read) and `POST` (sign-out). */
export const authProxyHandlers = { GET: proxyToApi, POST: proxyToApi, ANY: methodNotAllowed }
