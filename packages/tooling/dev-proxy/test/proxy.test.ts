import { afterAll, describe, expect, test } from 'bun:test'
import { gzipSync } from 'node:zlib'
import { createEdgeProxy } from '../src/proxy'
import { edgeRoutes } from '../src/routes'

const admin = Bun.serve({
  port: 0,
  async fetch(request, server) {
    if (request.headers.get('upgrade') === 'websocket') {
      return server.upgrade(request, {
        data: undefined,
        headers: { 'sec-websocket-protocol': request.headers.get('sec-websocket-protocol') ?? '' },
      })
        ? undefined
        : new Response(null, { status: 400 })
    }
    const { pathname, search } = new URL(request.url)
    if (pathname === '/redirect') return new Response(null, { status: 307, headers: { location: '/login' } })
    if (pathname === '/gzip') {
      return new Response(gzipSync('compressed body'), { headers: { 'content-encoding': 'gzip' } })
    }
    return Response.json(
      {
        method: request.method,
        path: pathname + search,
        host: request.headers.get('host'),
        forwardedHost: request.headers.get('x-forwarded-host'),
        cookie: request.headers.get('cookie'),
        body: await request.text(),
      },
      { headers: { 'set-cookie': 'session=1; Domain=tc96.localhost; Path=/; HttpOnly' } },
    )
  },
  websocket: {
    message(socket, message) {
      socket.send(`echo:${message}`)
    },
  },
})

const proxy = createEdgeProxy(
  edgeRoutes('tc96.localhost', {
    web: 'http://127.0.0.1:1',
    admin: `http://127.0.0.1:${admin.port}`,
    api: 'http://127.0.0.1:1',
  }),
)
const edge = Bun.serve({ port: 0, fetch: proxy.fetch, websocket: proxy.websocket })
const edgeUrl = `http://127.0.0.1:${edge.port}`

afterAll(() => {
  edge.stop(true)
  admin.stop(true)
})

describe('createEdgeProxy', () => {
  test('forwards method, path, query, cookie and body to the app the Host names, keeping that Host', async () => {
    const response = await fetch(`${edgeUrl}/acme/tasks?view=list`, {
      method: 'POST',
      headers: { host: 'app.tc96.localhost', cookie: 'session=1' },
      body: 'payload',
    })
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      method: 'POST',
      path: '/acme/tasks?view=list',
      host: 'app.tc96.localhost',
      forwardedHost: 'app.tc96.localhost',
      cookie: 'session=1',
      body: 'payload',
    })
    expect(response.headers.get('set-cookie')).toBe('session=1; Domain=tc96.localhost; Path=/; HttpOnly')
  })

  test('answers 404 for a host it does not serve', async () => {
    const response = await fetch(`${edgeUrl}/`, { headers: { host: 'evil.example' } })
    expect(response.status).toBe(404)
  })

  test('hands a redirect back instead of following it', async () => {
    const response = await fetch(`${edgeUrl}/redirect`, {
      headers: { host: 'app.tc96.localhost' },
      redirect: 'manual',
    })
    expect(response.status).toBe(307)
    expect(response.headers.get('location')).toBe('/login')
  })

  test('passes a compressed body through with its encoding', async () => {
    const response = await fetch(`${edgeUrl}/gzip`, { headers: { host: 'app.tc96.localhost' } })
    expect(await response.text()).toBe('compressed body')
  })

  test('relays a WebSocket with its subprotocol, as the HMR client opens it', async () => {
    const socket = new WebSocket(edgeUrl.replace('http', 'ws'), {
      protocols: ['vite-hmr'],
      headers: { host: 'app.tc96.localhost' },
    } as never)
    const reply = await new Promise<string>((resolve, reject) => {
      socket.addEventListener('open', () => socket.send('ping'))
      socket.addEventListener('message', (event) => resolve(String(event.data)))
      socket.addEventListener('error', reject)
    })
    expect(socket.protocol).toBe('vite-hmr')
    expect(reply).toBe('echo:ping')
    socket.close()
  })
})
