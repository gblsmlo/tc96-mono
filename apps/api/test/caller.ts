import { createAdapters } from '../src/adapters'
import { createApiApp } from '../src/app'
import type { ApiConfig, ApiDeps } from '../src/app'
import { TEST_WEB_URL } from './test-auth'

export type CallerRequest = {
  method: string
  path: string
  body?: unknown
  /** The `cookie` request header, as `signIn` returns it. */
  cookie?: string
  origin?: string
  /** Extra request headers, set after the defaults (a `content-type` here replaces the JSON one). */
  headers?: Record<string, string>
  /** A body sent as is, with no `content-type` of its own: a string, `FormData`, `URLSearchParams`. Wins over `body`. */
  rawBody?: string | FormData | URLSearchParams
}

export type CallerResponse = { status: number; headers: Headers; body: unknown }

export type Caller = (req: CallerRequest) => Promise<CallerResponse>

/**
 * The seam every route test goes through: the whole api in-process (no port), asked with a plain request and
 * answered with the status, the headers and the parsed body. `webOrigin` is the one CORS allows.
 */
export const createCaller = (
  deps: Omit<ApiDeps, 'adapters'> & Partial<Pick<ApiDeps, 'adapters'>>,
  { webOrigin = TEST_WEB_URL, openapiUi = false, authProxySecret, peerAddress }: Partial<ApiConfig> = {},
): Caller => {
  const app = createApiApp(
    { adapters: createAdapters(), ...deps },
    { webOrigin, openapiUi, authProxySecret, peerAddress },
  )
  return async ({ method, path, body, cookie, origin, headers: extra, rawBody }) => {
    const headers = new Headers()
    if (body !== undefined && rawBody === undefined) headers.set('content-type', 'application/json')
    if (cookie) headers.set('cookie', cookie)
    if (origin) headers.set('origin', origin)
    for (const [name, value] of Object.entries(extra ?? {})) headers.set(name, value)
    const init: RequestInit = { method, headers }
    if (rawBody !== undefined) init.body = rawBody
    else if (body !== undefined) init.body = JSON.stringify(body)
    const res = await app.handle(new Request(`http://localhost${path}`, init))
    const text = await res.text()
    const isJson = (res.headers.get('content-type') ?? '').includes('json')
    return { status: res.status, headers: res.headers, body: isJson && text ? JSON.parse(text) : text }
  }
}

export type FixtureUser = { name: string; email: string; password: string }

/** Signs the fixture user up from the web's origin and returns the session as a `cookie` request header. */
export const signIn = async (caller: Caller, user: FixtureUser): Promise<string> => {
  const res = await caller({ method: 'POST', path: '/api/auth/sign-up/email', body: user, origin: TEST_WEB_URL })
  const cookie = res.headers
    .getSetCookie()
    .map((entry) => entry.split(';')[0])
    .join('; ')
  if (res.status !== 200 || !cookie) throw new Error(`signIn: sign-up answered ${res.status}`)
  return cookie
}
