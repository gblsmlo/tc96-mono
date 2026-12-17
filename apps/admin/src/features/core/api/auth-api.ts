import { createServerOnlyFn } from '@tanstack/react-start'
import { appendResponseHeader, getRequestHeader } from '@tanstack/react-start/server'
import { serverEnv } from '../../../server/env'
import { upstreamFetch } from '../../../server/upstream'

/**
 * The answer of a Better Auth route of the api: its JSON on a 2xx, or the status with Better Auth's `code` and
 * `message` when it refused.
 */
export type AuthApiAnswer<T> =
  { ok: true; status: number; data: T } | { ok: false; status: number; code?: string; message?: string }

type Query = Record<string, string | undefined>

const readJson = async (response: Response): Promise<unknown> => {
  const text = await response.text()
  if (text === '') return null
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

const refusalOf = (status: number, body: unknown): AuthApiAnswer<never> => {
  const { code, message } = (body ?? {}) as { code?: unknown; message?: unknown }
  return {
    ok: false,
    status,
    ...(typeof code === 'string' && { code }),
    ...(typeof message === 'string' && { message }),
  }
}

/**
 * The client of the Better Auth routes the api serves under `/api/auth/*` (the organization plugin's, which the
 * typed client of `createApiClient` does not know), for the admin's server functions only.
 *
 * It forwards the visitor's `cookie` and the browser's own `Origin`: Better Auth refuses a change carrying a cookie
 * unless its `Origin` is trusted, and the admin never writes one for the browser (the same rule as the sign-out).
 * Every `Set-Cookie` of the answer goes back to the visitor, since a Better Auth route may renew the session or
 * rewrite it with a new active organization. Every call goes through `upstreamFetch`: an api that does not answer in
 * time throws an `UpstreamError`, for the route's error page.
 */
export const createAuthApi = createServerOnlyFn(() => {
  const { API_URL } = serverEnv()
  const fetch = upstreamFetch()
  const headers = new Headers({ accept: 'application/json' })
  const cookie = getRequestHeader('cookie')
  const origin = getRequestHeader('origin')
  if (cookie) headers.set('cookie', cookie)
  if (origin) headers.set('origin', origin)

  const call = async <T>(method: 'GET' | 'POST', path: string, init: { query?: Query; body?: unknown }) => {
    const url = new URL(`/api/auth${path}`, API_URL)
    for (const [name, value] of Object.entries(init.query ?? {}))
      if (value !== undefined) url.searchParams.set(name, value)
    const sent = new Headers(headers)
    if (init.body !== undefined) sent.set('content-type', 'application/json')
    const response = await fetch(
      url,
      init.body === undefined ? { method, headers: sent } : { method, headers: sent, body: JSON.stringify(init.body) },
    )
    const cookies = response.headers.getSetCookie()
    if (cookies.length > 0) appendResponseHeader('set-cookie', cookies)
    const body = await readJson(response)
    return response.ok
      ? { ok: true as const, status: response.status, data: body as T }
      : refusalOf(response.status, body)
  }

  return {
    get: <T>(path: string, query?: Query): Promise<AuthApiAnswer<T>> => call<T>('GET', path, { query }),
    post: <T>(path: string, body: unknown): Promise<AuthApiAnswer<T>> => call<T>('POST', path, { body }),
  }
})
