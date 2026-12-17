import { describe, expect, test } from 'bun:test'
import { Elysia } from 'elysia'
import { crossOriginPolicy, forbiddenOriginProblem, forbiddenOriginProblemSchema } from '../src'

const WEB = 'http://localhost:3000'
const ADMIN = 'http://localhost:4000'
const EVIL = 'https://evil.example'

const MUTATIONS = ['POST', 'PUT', 'PATCH', 'DELETE'] as const

/** An app behind the policy whose handlers count their runs, so a test sees whether a refused request reached one. */
const appBehindPolicy = () => {
  const ran: string[] = []
  const app = new Elysia()
    .use(crossOriginPolicy({ allowedOrigins: [WEB, ADMIN] }))
    .get('/things', () => ({ things: [] }))
    .all('/things', ({ request }) => {
      ran.push(request.method)
      return { ok: true }
    })
  return { app, ran }
}

const request = (method: string, headers: Record<string, string> = {}) =>
  new Request('http://localhost/things', { method, headers })

const preflight = (origin: string) =>
  request('OPTIONS', {
    origin,
    'access-control-request-method': 'POST',
    'access-control-request-headers': 'content-type',
  })

const corsHeaders = (res: Response) => ({
  origin: res.headers.get('access-control-allow-origin'),
  credentials: res.headers.get('access-control-allow-credentials'),
})

describe('crossOriginPolicy, CORS', () => {
  test.each([WEB, ADMIN])(
    'a preflight from %s gets credentials for that origin, the methods and the headers',
    async (origin) => {
      const res = await appBehindPolicy().app.handle(preflight(origin))
      expect(res.status).toBe(204)
      expect(corsHeaders(res)).toEqual({ origin, credentials: 'true' })
      expect(res.headers.get('access-control-allow-methods')).toContain('POST')
      expect(res.headers.get('access-control-allow-headers')).toBe('content-type')
      expect(res.headers.get('vary')).toContain('Origin')
    },
  )

  test.each([EVIL, 'null', 'http://localhost:3001', 'https://localhost:3000', 'http://localhost:3000.evil.example'])(
    'a preflight from %s gets no CORS header',
    async (origin) => {
      const res = await appBehindPolicy().app.handle(preflight(origin))
      expect(corsHeaders(res)).toEqual({ origin: null, credentials: null })
      expect(res.headers.get('access-control-allow-methods')).toBeNull()
    },
  )

  test('a read from an allowed origin carries the CORS headers; one from elsewhere is answered without them', async () => {
    const { app } = appBehindPolicy()
    const fromWeb = await app.handle(request('GET', { origin: WEB }))
    expect(fromWeb.status).toBe(200)
    expect(corsHeaders(fromWeb)).toEqual({ origin: WEB, credentials: 'true' })

    const fromEvil = await app.handle(request('GET', { origin: EVIL }))
    expect(fromEvil.status).toBe(200)
    expect(corsHeaders(fromEvil)).toEqual({ origin: null, credentials: null })
  })
})

describe('crossOriginPolicy, the Origin check', () => {
  test.each(MUTATIONS)(
    '%s from a foreign origin answers 403 FORBIDDEN_ORIGIN and never runs the handler',
    async (method) => {
      const { app, ran } = appBehindPolicy()
      const res = await app.handle(request(method, { origin: EVIL }))
      expect(res.status).toBe(403)
      expect(res.headers.get('content-type')).toStartWith('application/problem+json')
      expect(await res.json()).toEqual(forbiddenOriginProblem())
      expect(corsHeaders(res)).toEqual({ origin: null, credentials: null })
      expect(ran).toEqual([])
    },
  )

  test('any method that is not a read is a mutation, not only the four usual ones', async () => {
    const { app, ran } = appBehindPolicy()
    const res = await app.handle(request('PROPFIND', { origin: EVIL }))
    expect(res.status).toBe(403)
    expect(ran).toEqual([])
  })

  test.each([
    'null',
    'http://localhost:3000/',
    'http://localhost:3000.evil.example',
    'https://localhost:3000',
    'http://LOCALHOST:3000',
  ])('Origin %s is foreign: only an exact match is allowed', async (origin) => {
    const { app, ran } = appBehindPolicy()
    expect((await app.handle(request('POST', { origin }))).status).toBe(403)
    expect(ran).toEqual([])
  })

  test.each(MUTATIONS)('%s from the web or the admin reaches the handler', async (method) => {
    const { app, ran } = appBehindPolicy()
    for (const origin of [WEB, ADMIN]) expect((await app.handle(request(method, { origin }))).status).toBe(200)
    expect(ran).toEqual([method, method])
  })

  test.each(MUTATIONS)('%s without an Origin header is not refused by this check', async (method) => {
    const { app, ran } = appBehindPolicy()
    const res = await app.handle(request(method))
    expect(res.status).toBe(200)
    expect(corsHeaders(res)).toEqual({ origin: null, credentials: null })
    expect(ran).toEqual([method])
  })

  test('the 403 comes before routing: a route that does not exist is refused the same way', async () => {
    const res = await appBehindPolicy().app.handle(
      new Request('http://localhost/nowhere', { method: 'POST', headers: { origin: EVIL } }),
    )
    expect(res.status).toBe(403)
    expect(await res.json()).toEqual(forbiddenOriginProblem())
  })

  test('the 403 body matches its schema, with the code the client turns into the pt-BR message', () => {
    expect(forbiddenOriginProblemSchema.parse(forbiddenOriginProblem()).code).toBe('FORBIDDEN_ORIGIN')
  })
})

describe('crossOriginPolicy, the list', () => {
  test.each([
    'http://localhost:3000/',
    'https://example.com/admin',
    '*',
    'localhost:3000',
    'null',
    'ftp://example.com',
  ])('refuses %p at construction: it is not an exact http(s) origin', (origin) => {
    expect(() => crossOriginPolicy({ allowedOrigins: [WEB, origin] })).toThrow('crossOriginPolicy')
  })

  test('with an empty list, every Origin is foreign', async () => {
    const app = new Elysia().use(crossOriginPolicy({ allowedOrigins: [] })).post('/things', () => 'ran')
    const res = await app.handle(request('POST', { origin: WEB }))
    expect(res.status).toBe(403)
  })
})
