import { createHash, timingSafeEqual } from 'node:crypto'
import { isIP } from 'node:net'
import { type Auth, CLIENT_IP_HEADER } from '@tc96/auth'
import { Elysia, status } from 'elysia'
import { PROBLEM_CONTENT_TYPE, problem } from '../problem'

/** The header the admin sends, next to the shared secret, with the address of the browser that called it. */
export const PROXY_SECRET_HEADER = 'x-tc96-proxy-secret'

/** How the api learns the peer that opened the connection: `server.requestIP`, or a resolver a test injects. */
export type PeerAddress = (request: Request) => string | undefined

export type AuthPluginOptions = {
  /** `AUTH_PROXY_SECRET`. Absent: a forwarded address is never trusted. */
  proxySecret?: string
  peerAddress?: PeerAddress
}

const digest = (value: string) => createHash('sha256').update(value).digest()

// An empty configured secret and an empty header are never a match: `''` equals `''`, and a secret that is not set must
// trust nothing.
const secretMatches = (given: string | null, secret: string | undefined) =>
  !!secret && !!given && timingSafeEqual(digest(given), digest(secret))

// What Better Auth may read as the client address (apps/api/README.md, "Endereço do cliente"): the forwarded one only
// from a request to `/api/auth/*` that carries the proxy secret and a real address, and the connecting peer otherwise.
// Every other header Better Auth could read is not configured (`ipAddressHeaders` is this one).
const withClientAddress = (request: Request, options: AuthPluginOptions, peer: string | undefined) => {
  const headers = new Headers(request.headers)
  const forwarded = headers.get(CLIENT_IP_HEADER)?.trim() ?? ''
  const trusted = secretMatches(headers.get(PROXY_SECRET_HEADER), options.proxySecret) && isIP(forwarded) !== 0
  headers.delete(CLIENT_IP_HEADER)
  headers.delete(PROXY_SECRET_HEADER)
  const address = trusted ? forwarded : peer
  if (address) headers.set(CLIENT_IP_HEADER, address)
  return headers
}

// A request's session, read once however many hooks ask (the parse hook, the macro's `transform`, its `resolve`). The
// client address header is never part of it.
export type Session = NonNullable<Awaited<ReturnType<Auth['api']['getSession']>>>
const sessions = new WeakMap<Request, Promise<Session | null>>()

export const sessionOf = (auth: Auth, request: Request): Promise<Session | null> => {
  const cached = sessions.get(request)
  if (cached) return cached
  const headers = new Headers(request.headers)
  headers.delete(CLIENT_IP_HEADER)
  headers.delete(PROXY_SECRET_HEADER)
  const read = auth.api.getSession({ headers })
  sessions.set(request, read)
  return read
}

/** Throws the 401 problem: Elysia carries a status thrown from a hook as the answer (the app's `onError` returns it). */
export const unauthorized = () => status(401, problem(401, 'Unauthorized'))

/** Throws the 415 problem: a route outside `/api/auth/*` reads `application/json` and nothing else. */
export const unsupportedMediaType = () =>
  status(415, problem(415, 'Unsupported media type', { detail: 'Send application/json' }))

/**
 * A body is JSON or there is none (ASVS 3.5.1: a cross-site form post is never parsed, whatever the cookie). A request
 * with no content type and no body is no body (a confirm, a delete); anything else that is not `application/json` is a
 * 415. It runs after the access checks (401, then 403), and before validation (422).
 */
export const requireJsonBody = (request: Request) => {
  const type = request.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase()
  if (type === 'application/json') return
  if (!type && request.body === null) return
  throw unsupportedMediaType()
}

/**
 * Better Auth inside the api, as the Elysia integration suggests: its handler, and an `auth` macro a
 * route opts into with `{ auth: true }` to receive `user` and `session`, or answer 401.
 *
 * Deny by default, in order: a request with no session is a 401 whatever its body, a malformed one included. Elysia
 * parses the body before any macro runs, so the session is also read in a global `onParse` hook (a throw there reaches
 * the app's `onError` as a `ParseError` whose `cause` is the status). Every route of every module is behind a session;
 * the handler below is registered first, so the hook does not apply to it, and a route with no body never parses.
 *
 * The handler takes `/api/auth/*` only, not `.mount(auth.handler)`: a mount without a path claims
 * `/*`, and every unknown route would get Better Auth's 404 instead of a Problem Details one. A
 * mount with a path strips it, and Better Auth no longer finds its `basePath`.
 */
export const authPlugin = (auth: Auth, options: AuthPluginOptions = {}) =>
  new Elysia({ name: 'better-auth' })
    .all(
      '/api/auth/*',
      ({ request, server }) => {
        const peer = options.peerAddress ? options.peerAddress(request) : server?.requestIP(request)?.address
        return auth.handler(new Request(request, { headers: withClientAddress(request, options, peer) }))
      },
      { parse: 'none', detail: { hide: true } },
    )
    .onParse({ as: 'global' }, async ({ request }) => {
      if (!(await sessionOf(auth, request))) throw unauthorized()
    })
    .macro({
      auth: {
        // Runs while the body is unread, after the global hook's 401: a form body is a 415 (a session is all it has).
        parse({ request }) {
          requireJsonBody(request)
        },
        // Elysia validates before `resolve`; `transform` runs first, so a request with no session is a 401 even
        // when its query or JSON body is invalid (deny by default). A thrown status keeps the answer it carries.
        async transform({ set, request }) {
          if (await sessionOf(auth, request)) return
          set.headers['content-type'] = PROBLEM_CONTENT_TYPE
          throw unauthorized()
        },
        async resolve({ set, request }) {
          const session = await sessionOf(auth, request)
          // A resolve that answers skips the app's onAfterHandle, so it sets the content type itself.
          if (!session) {
            set.headers['content-type'] = PROBLEM_CONTENT_TYPE
            return unauthorized()
          }
          return { user: session.user, session: session.session }
        },
      },
    })
