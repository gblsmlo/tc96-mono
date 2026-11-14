import type { AuthFetch } from './auth-client'

/** The hop-by-hop headers of RFC 9110 §7.6.1, plus `host` and `content-length`, which the forwarded request sets. */
const REQUEST_HEADERS_DROPPED = [
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
  'host',
  'content-length',
]

/**
 * The connection headers of the api's answer, plus `content-encoding` and `content-length`: fetch already decoded the
 * body, so the encoding headers would make the browser decode it twice.
 */
const RESPONSE_HEADERS_DROPPED = ['connection', 'keep-alive', 'transfer-encoding', 'content-encoding', 'content-length']

/**
 * The api URL of a proxied request: the request's path and query on the api's origin. Built by setting `pathname`,
 * never by resolving a relative URL, and a path that starts with `//` (another host, once resolved) is refused.
 */
const targetOf = (request: Request, apiUrl: string) => {
  const api = new URL(apiUrl)
  if (api.pathname !== '/' || api.search !== '' || api.hash !== '') {
    throw new Error(`proxyAuthRequest: apiUrl must be an origin (scheme and host, no path), got ${apiUrl}`)
  }
  const { pathname, search } = new URL(request.url)
  // `//host/...` reads as a protocol-relative URL anywhere it is resolved again: never forward it.
  if (pathname.startsWith('//')) {
    throw new Error(`proxyAuthRequest: refused the path ${pathname}, which would leave the api origin ${api.origin}`)
  }
  const target = new URL(api.origin)
  target.pathname = pathname
  target.search = search
  if (target.origin !== api.origin) {
    throw new Error(`proxyAuthRequest: the request would leave the api origin ${api.origin}`)
  }
  return target
}

/**
 * Server handler: forwards a `/api/auth/*` request to the api, so Better Auth sets its cookie on the app's own origin
 * and the api URL never reaches the browser. `apiUrl` is the api's origin (scheme and host, no path): an `apiUrl` with
 * a path throws instead of dropping it. It keeps the method, path, query and body, drops the hop-by-hop headers of
 * RFC 9110 §7.6.1 with `host` and `content-length`, never follows a redirect (`redirect: 'manual'`), and answers
 * without the connection headers, `content-encoding` and `content-length`. A network failure of the api propagates:
 * the route decides its status.
 */
export async function proxyAuthRequest(
  request: Request,
  apiUrl: string,
  { fetch = globalThis.fetch }: { fetch?: AuthFetch } = {},
): Promise<Response> {
  const target = targetOf(request, apiUrl)
  const headers = new Headers(request.headers)
  for (const name of REQUEST_HEADERS_DROPPED) headers.delete(name)
  const hasBody = request.method !== 'GET' && request.method !== 'HEAD'

  const response = await fetch(target, {
    method: request.method,
    headers,
    body: hasBody ? await request.arrayBuffer() : undefined,
    redirect: 'manual',
  })

  const responseHeaders = new Headers(response.headers)
  for (const name of RESPONSE_HEADERS_DROPPED) responseHeaders.delete(name)
  return new Response(response.body, { status: response.status, headers: responseHeaders })
}
