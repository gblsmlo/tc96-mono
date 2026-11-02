// What the browser sends that Better Auth reads. Everything else (host, connection, length) belongs to the hop.
const FORWARDED_REQUEST_HEADERS = ['accept', 'content-type', 'cookie', 'origin', 'user-agent']

// What a re-built response must not copy: the body is already decoded and re-sent, so its framing headers are stale.
const DROPPED_RESPONSE_HEADERS = new Set([
  'connection',
  'content-encoding',
  'content-length',
  'keep-alive',
  'transfer-encoding',
])

/**
 * Relays a request on `/api/auth/*` to the api and its answer back, `Set-Cookie` included, so the session cookie
 * lands on the admin's own host. The method, the path with its query, the body and the cookie go through; the
 * api's redirects are handed back as they are, never followed.
 */
export async function proxyAuthRequest(
  request: Request,
  { apiUrl, fetch: doFetch = fetch }: { apiUrl: string; fetch?: typeof fetch },
): Promise<Response> {
  const incoming = new URL(request.url)
  const target = new URL(`${incoming.pathname}${incoming.search}`, apiUrl)
  const headers = new Headers()
  for (const name of FORWARDED_REQUEST_HEADERS) {
    const value = request.headers.get(name)
    if (value) headers.set(name, value)
  }
  const hasBody = request.method !== 'GET' && request.method !== 'HEAD'
  const upstream = await doFetch(target, {
    method: request.method,
    headers,
    body: hasBody ? await request.arrayBuffer() : undefined,
    redirect: 'manual',
  })

  const relayed = new Headers()
  upstream.headers.forEach((value, name) => {
    if (name !== 'set-cookie' && !DROPPED_RESPONSE_HEADERS.has(name)) relayed.set(name, value)
  })
  for (const cookie of upstream.headers.getSetCookie()) relayed.append('set-cookie', cookie)
  const empty = upstream.status === 204 || upstream.status === 205 || upstream.status === 304
  return new Response(empty ? null : upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: relayed,
  })
}
