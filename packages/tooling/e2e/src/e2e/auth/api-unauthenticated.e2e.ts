import type { APIRequestContext } from '@playwright/test'
import { expect, newAccount, test } from '../../fixtures'

// Journey 6 (#80): the api without a cookie, from a request context of its own. Its `storageState` is empty on
// purpose: under the test runner, `playwright.request.newContext()` inherits the project's `use` options, so without
// it the context would carry the saved session of the `chromium` project.
let api: APIRequestContext

test.beforeEach(async ({ playwright, env }) => {
  api = await playwright.request.newContext({ baseURL: env.apiUrl, storageState: { cookies: [], origins: [] } })
})

test.afterEach(async () => {
  await api.dispose()
})

// A sample of the guarded routes, one per method and path of the users module plus /me, as a browser-level check.
// The complete list is not kept here: apps/api/test/route-inventory.test.ts derives every route from the app and
// fails for one that does not require a session (`{ auth: true }`, or a `permission:` as the users routes declare,
// AUTHZ-01). A body that would fail validation still gets the 401: the session is checked first.
const guarded = [
  { method: 'GET', path: '/users' },
  { method: 'GET', path: '/users?limit=1&offset=0' },
  { method: 'POST', path: '/users', data: { name: 'Pessoa E2E', email: 'e2e+unauthenticated@example.com' } },
  { method: 'POST', path: '/users', data: {} },
  { method: 'GET', path: '/users/1' },
  { method: 'PATCH', path: '/users/1', data: { name: 'Outro nome' } },
  { method: 'DELETE', path: '/users/1' },
  { method: 'GET', path: '/me' },
] as const

test('every guarded route answers 401 Problem Details without a cookie', { tag: '@auth' }, async () => {
  for (const route of guarded) {
    const response = await api.fetch(route.path, {
      method: route.method,
      ...('data' in route ? { data: route.data } : {}),
    })
    const name = `${route.method} ${route.path}`
    expect(response.status(), name).toBe(401)
    expect(response.headers()['content-type'], name).toContain('application/problem+json')
    expect(await response.json(), name).toMatchObject({
      type: expect.any(String),
      title: expect.any(String),
      status: 401,
    })
    expect(response.headers()['set-cookie'], name).toBeUndefined()
  }
})

// The control: the 401s above come from the missing cookie, not from a route that is gone. The test's own `request`
// carries the saved session of the `chromium` project.
test('with the saved session, the same api answers the users list', { tag: '@auth' }, async ({ request, env }) => {
  const response = await request.get(`${env.apiUrl}/users`)
  expect(response.status()).toBe(200)
  expect(await response.json()).toMatchObject({ items: expect.any(Array), total: expect.any(Number) })
})

// AUTHZ-01: a session is not enough. A user who just signed up belongs to no organization, and the users routes
// answer 403 Problem Details with the machine-readable reason the admin reads.
test(
  'a signed-in user with no organization gets 403 no-organization on the users routes',
  { tag: '@auth' },
  async ({ playwright, env, signUpThroughApi, cleanupUser }) => {
    const account = newAccount()
    const fresh = await playwright.request.newContext({
      baseURL: env.apiUrl,
      storageState: { cookies: [], origins: [] },
    })
    try {
      await signUpThroughApi(account, fresh)
      expect((await fresh.get('/me')).status()).toBe(200)
      const response = await fresh.get('/users?limit=1&offset=0')
      expect(response.status()).toBe(403)
      expect(response.headers()['content-type']).toContain('application/problem+json')
      expect(await response.json()).toEqual({
        type: 'about:blank',
        title: 'Forbidden',
        status: 403,
        reason: 'no-organization',
        detail: 'No active organization',
      })
    } finally {
      await fresh.dispose()
      await cleanupUser(account.email)
    }
  },
)

test('/health answers 200 without a cookie', { tag: '@auth' }, async () => {
  const response = await api.get('/health')
  expect(response.status()).toBe(200)
  expect(await response.json()).toEqual({ status: 'ok' })
})
