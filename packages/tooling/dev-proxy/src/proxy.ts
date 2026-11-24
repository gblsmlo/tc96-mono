import type { Server, ServerWebSocket } from 'bun'
import { upstreamFor } from './routes'

type Relay = { target: string; protocols: string[]; upstream?: WebSocket; pending: (string | Buffer)[] }

/**
 * Forwards each request to the app its `Host` names, keeping that `Host`, and relays WebSockets, so the dev servers'
 * HMR works through the edge.
 */
export function createEdgeProxy(routes: Map<string, string>) {
  return {
    fetch: (request: Request, server: Server<Relay>): Promise<Response> | Response | undefined => {
      const host = request.headers.get('host')
      const upstream = upstreamFor(host, routes)
      if (!upstream) return new Response(`No app is served on ${host}`, { status: 404 })

      const { pathname, search } = new URL(request.url)
      const target = new URL(pathname + search, upstream)

      if (request.headers.get('upgrade')?.toLowerCase() === 'websocket') {
        target.protocol = target.protocol === 'https:' ? 'wss:' : 'ws:'
        const protocols = (request.headers.get('sec-websocket-protocol') ?? '')
          .split(',')
          .map((protocol) => protocol.trim())
          .filter(Boolean)
        const upgraded = server.upgrade(request, {
          data: { target: target.href, protocols, pending: [] },
          headers: protocols[0] ? { 'sec-websocket-protocol': protocols[0] } : undefined,
        })
        return upgraded ? undefined : new Response('WebSocket upgrade failed', { status: 400 })
      }

      const headers = new Headers(request.headers)
      headers.set('x-forwarded-host', host ?? '')
      headers.set('x-forwarded-proto', 'http')
      // decompress: false hands the body over as the app encoded it, matching the content-encoding header it sent.
      return fetch(target, {
        method: request.method,
        headers,
        body: request.body,
        redirect: 'manual',
        decompress: false,
      })
    },

    websocket: {
      open(socket: ServerWebSocket<Relay>) {
        const upstream = new WebSocket(socket.data.target, socket.data.protocols)
        upstream.binaryType = 'arraybuffer'
        socket.data.upstream = upstream
        upstream.addEventListener('open', () => {
          for (const message of socket.data.pending) upstream.send(message)
          socket.data.pending = []
        })
        upstream.addEventListener('message', (event) => socket.send(event.data as string | ArrayBuffer))
        upstream.addEventListener('close', () => socket.close())
        upstream.addEventListener('error', () => socket.close(1011))
      },
      message(socket: ServerWebSocket<Relay>, message: string | Buffer) {
        const { upstream } = socket.data
        if (upstream?.readyState === WebSocket.OPEN) upstream.send(message)
        else socket.data.pending.push(message)
      },
      close(socket: ServerWebSocket<Relay>) {
        socket.data.upstream?.close()
      },
    },
  }
}
