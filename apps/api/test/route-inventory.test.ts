import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { Elysia } from 'elysia'
import { createApiApp } from '../src/app'
import { createTestDb } from '@tc96/database/testing'
import { createTestAuth, testAllowedOrigins, testOrigins } from './test-auth'

// Every route of the api requires a session unless it is listed here, with the reason. A new route fails this test
// until it declares `auth: true` or a `permission` (which asks for the session first), or joins the list on purpose.
const PUBLIC_ROUTES: { method: string; path: RegExp; reason: string }[] = [
  // The one route authPlugin mounts, pinned exactly: a new route under /api/auth/ (say POST /api/auth/export) is not
  // Better Auth's, and must prove its session like any other.
  { method: 'ALL', path: /^\/api\/auth\/\*$/, reason: 'Better Auth: sign-up, sign-in and the session itself' },
  { method: 'GET', path: /^\/health$/, reason: 'liveness, read by the platform without a session' },
  { method: 'GET', path: /^\/openapi$/, reason: 'the API reference page, a description of the routes with no data' },
  { method: 'GET', path: /^\/openapi\/json$/, reason: 'the OpenAPI document the reference page and generators read' },
  {
    method: 'OPTIONS',
    path: /^\/\*?$/,
    reason: 'the CORS preflight of crossOriginPolicy, which a browser sends without cookies',
  },
]

type Route = { method: string; path: string }
const matches = ({ method, path }: (typeof PUBLIC_ROUTES)[number], route: Route) =>
  method === route.method && path.test(route.path)
const isPublic = (route: Route) => PUBLIC_ROUTES.some((entry) => matches(entry, route))

let db: Awaited<ReturnType<typeof createTestDb>>
beforeAll(async () => {
  db = await createTestDb()
})
afterAll(() => db.$client.close())

const app = () => createApiApp({ db, allowedOrigins: testAllowedOrigins, auth: createTestAuth(db), log: () => {} })

const FOREIGN_ORIGIN = 'https://evil.example'
const MUTATIONS = ['POST', 'PUT', 'PATCH', 'DELETE'] as const
const urlOf = (path: string) => `http://localhost${path.replace(/:[^/]+/g, '1').replace(/\*$/, 'sign-up/email')}`

describe('route inventory', () => {
  test('lists the public routes it knows, so a stale entry is noticed', () => {
    const routes = app().routes
    for (const entry of PUBLIC_ROUTES) expect(routes.some((route) => matches(entry, route))).toBe(true)
  })

  test('a route the app adds under /api/auth/ is not covered by the Better Auth entry', () => {
    expect(isPublic({ method: 'ALL', path: '/api/auth/*' })).toBe(true)
    expect(isPublic({ method: 'POST', path: '/api/auth/export' })).toBe(false)
    expect(isPublic({ method: 'GET', path: '/api/auth/*' })).toBe(false)
    expect(isPublic({ method: 'POST', path: '/health' })).toBe(false)
  })

  test('every other route answers 401 in Problem Details without a cookie', async () => {
    const routes = app().routes.filter((route) => !isPublic(route))
    // The users routes and GET /me, at least: an empty list would pass without proving anything.
    expect(routes.length).toBeGreaterThanOrEqual(6)

    for (const { method, path } of routes) {
      const url = `http://localhost${path.replace(/:[^/]+/g, '1')}`
      const res = await app().handle(new Request(url, { method: method === 'ALL' ? 'GET' : method }))
      expect({ route: `${method} ${path}`, status: res.status }).toEqual({ route: `${method} ${path}`, status: 401 })
      expect(res.headers.get('content-type')).toStartWith('application/problem+json')
      expect(await res.json()).toEqual({ type: 'about:blank', title: 'Unauthorized', status: 401 })
    }
  })
})

// Every route, public ones included, refuses a mutation from a foreign Origin with no declaration of its own: the
// check sits in front of the router, so a route is born with it.
describe('route inventory, the Origin check', () => {
  test('every route and every mutation method, from a foreign Origin, answers 403 FORBIDDEN_ORIGIN', async () => {
    const routes = app().routes
    // Better Auth's, /health, the docs, the preflight and every capability's: an empty list would prove nothing.
    expect(routes.length).toBeGreaterThanOrEqual(12)

    for (const { method, path } of routes)
      for (const mutation of MUTATIONS) {
        const res = await app().handle(
          new Request(urlOf(path), { method: mutation, headers: { origin: FOREIGN_ORIGIN } }),
        )
        const route = `${mutation} ${path} (declared ${method})`
        expect({ route, status: res.status }).toEqual({ route, status: 403 })
        expect(res.headers.get('content-type')).toStartWith('application/problem+json')
        expect(((await res.json()) as { code: string }).code).toBe('FORBIDDEN_ORIGIN')
      }
  })

  test('a route added after the app is built is refused too, without its handler ever running', async () => {
    let ran = 0
    const later = app().use(
      new Elysia().post('/born-later', () => {
        ran += 1
        return { ok: true }
      }),
    )

    const refused = await later.handle(
      new Request('http://localhost/born-later', { method: 'POST', headers: { origin: FOREIGN_ORIGIN } }),
    )
    expect(refused.status).toBe(403)
    expect(ran).toBe(0)

    // The same route still works for the web: the check refuses the origin, not the route.
    const allowed = await later.handle(
      new Request('http://localhost/born-later', { method: 'POST', headers: { origin: testOrigins.web } }),
    )
    expect(allowed.status).toBe(200)
    expect(ran).toBe(1)
  })
})
