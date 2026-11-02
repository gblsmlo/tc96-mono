// What the browser sends that Better Auth reads. Everything else (host, connection, length, and every forwarding header
// such as `x-forwarded-for`) belongs to the hop or is set by this proxy alone.
const FORWARDED_REQUEST_HEADERS = ['accept', 'content-type', 'cookie', 'origin', 'user-agent']

// The only response headers handed back to the browser. `Access-Control-*` is never among them: the api's CORS answer is
// for the web's origin (ADR-0004), and on the admin host it would grant that origin access to the admin's own paths.
const RELAYED_RESPONSE_HEADERS = new Set(['cache-control', 'content-type', 'location', 'retry-after', 'x-retry-after'])

const AUTH_PREFIX = '/api/auth/'

// An encoded `/` or `\` could walk out of `/api/auth/` after the api decodes it.
const ENCODED_SEPARATOR = /%2f|%5c/i

const notFound = () =>
  Response.json(
    { type: 'about:blank', title: 'Not Found', status: 404 },
    { status: 404, headers: { 'content-type': 'application/problem+json' } },
  )

export type ProxyOptions = {
  apiUrl: string
  fetch?: typeof fetch
  /** The admin server's connecting peer, never a header the browser sent. It replaces `x-tc96-client-ip`. */
  clientAddress: string
  /** `AUTH_PROXY_SECRET`: sent as `x-tc96-proxy-secret` only when set, so the api trusts `clientAddress`. */
  proxySecret?: string
}

/**
 * Relays a request on `/api/auth/*` to the api and its answer back, `Set-Cookie` included, so the session cookie
 * lands on the admin's own host. The method, the path with its query, the body and the cookie go through; the
 * api's redirects are handed back as they are, never followed. A path outside `/api/auth/` (matched exactly, case
 * included) or one carrying an encoded separator answers 404 without a call. The api reads the client's address from
 * `x-tc96-client-ip`, which is set here from `clientAddress` and replaces whatever the browser sent.
 */
export async function proxyAuthRequest(
  request: Request,
  { apiUrl, fetch: doFetch = fetch, clientAddress, proxySecret }: ProxyOptions,
): Promise<Response> {
  const incoming = new URL(request.url)
  if (!incoming.pathname.startsWith(AUTH_PREFIX) || ENCODED_SEPARATOR.test(incoming.pathname)) return notFound()

  const target = new URL(`${incoming.pathname}${incoming.search}`, apiUrl)
  const headers = new Headers()
  for (const name of FORWARDED_REQUEST_HEADERS) {
    const value = request.headers.get(name)
    if (value) headers.set(name, value)
  }
  headers.set('x-tc96-client-ip', clientAddress)
  if (proxySecret) headers.set('x-tc96-proxy-secret', proxySecret)
  const hasBody = request.method !== 'GET' && request.method !== 'HEAD'
  const upstream = await doFetch(target, {
    method: request.method,
    headers,
    body: hasBody ? await request.arrayBuffer() : undefined,
    redirect: 'manual',
  })

  const relayed = new Headers()
  upstream.headers.forEach((value, name) => {
    if (RELAYED_RESPONSE_HEADERS.has(name)) relayed.set(name, value)
  })
  for (const cookie of upstream.headers.getSetCookie()) relayed.append('set-cookie', cookie)
  const empty = upstream.status === 204 || upstream.status === 205 || upstream.status === 304
  return new Response(empty ? null : upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: relayed,
  })
}
