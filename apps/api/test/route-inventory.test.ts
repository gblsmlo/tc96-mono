import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { createApiApp } from '../src/app'
import { createTestDb } from '@tc96/database/testing'
import { createTestAuth } from './test-auth'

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
    reason: 'the CORS preflight of @elysiajs/cors, which a browser sends without cookies',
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

const app = () => createApiApp({ db, auth: createTestAuth(db) })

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
