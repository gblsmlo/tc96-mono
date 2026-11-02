import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'bun:test'
import { createOptionalStorageClient } from '@tc96/storage'
import { createTestDb } from '@tc96/database/testing'
import { sql } from 'drizzle-orm'
import { createAdapters } from '../src/adapters'
import { createApiApp } from '../src/app'
import { createCaller, signIn } from './caller'
import { createTestAuth, TEST_ADMIN_URL, TEST_WEB_URL } from './test-auth'

// The api's conventions: cookie domain, trusted origins, CORS, problem bodies, no-store, optional storage.

let db: Awaited<ReturnType<typeof createTestDb>>
beforeAll(async () => {
  db = await createTestDb()
})
beforeEach(async () => {
  await db.execute(sql`truncate table users restart identity cascade`)
})
afterAll(() => db.$client.close())

const caller = (authOptions = {}) => createCaller({ db, auth: createTestAuth(db, authOptions), storage: null })
const ada = { name: 'Ada Lovelace', email: 'ada@example.com', password: 'correct horse battery' }
const signUp = (call: ReturnType<typeof caller>) =>
  call({ method: 'POST', path: '/api/auth/sign-up/email', body: ada, origin: TEST_WEB_URL })

describe('cookie domain', () => {
  test('sets Domain on the session cookie only when AUTH_COOKIE_DOMAIN is given', async () => {
    const withDomain = await signUp(caller({ cookieDomain: 'example.com' }))
    expect(withDomain.status).toBe(200)
    expect(withDomain.headers.getSetCookie().join('\n')).toContain('Domain=example.com')

    await db.execute(sql`truncate table users restart identity cascade`)
    const hostOnly = await signUp(caller({ cookieDomain: undefined }))
    expect(hostOnly.status).toBe(200)
    expect(hostOnly.headers.getSetCookie().join('\n')).not.toContain('Domain=')
  })
})

describe('trusted origins', () => {
  // Better Auth switches its origin check off under NODE_ENV=test; turn it on, as it runs in production.
  const signInFrom = async (origin: string) => {
    const auth = createTestAuth(db)
    ;(await auth.$context).skipOriginCheck = false
    const call = createCaller({ db, auth, storage: null })
    await signUp(call)
    return call({
      method: 'POST',
      path: '/api/auth/sign-in/email',
      body: { email: ada.email, password: ada.password },
      origin,
    })
  }

  test('accepts the web and the admin', async () => {
    expect((await signInFrom(TEST_WEB_URL)).status).toBe(200)
    expect((await signInFrom(TEST_ADMIN_URL)).status).toBe(200)
  })

  test('trusts the api own origin plus exactly WEB_URL and ADMIN_URL', async () => {
    const context = await createTestAuth(db).$context
    expect([...context.trustedOrigins].sort()).toEqual(['http://localhost:3000', TEST_WEB_URL, TEST_ADMIN_URL].sort())
  })

  test('refuses any other origin', async () => {
    expect((await signInFrom('http://evil.test')).status).toBe(403)
  })
})

describe('CORS', () => {
  const preflight = (origin: string) => caller()({ method: 'OPTIONS', path: '/api/auth/sign-in/email', origin })

  test('answers the web origin with credentials allowed', async () => {
    const res = await preflight(TEST_WEB_URL)
    expect(res.headers.get('access-control-allow-origin')).toBe(TEST_WEB_URL)
    expect(res.headers.get('access-control-allow-credentials')).toBe('true')
  })

  test('answers neither the admin nor another origin', async () => {
    for (const origin of [TEST_ADMIN_URL, 'http://evil.test']) {
      const res = await preflight(origin)
      expect(res.headers.get('access-control-allow-origin')).toBeNull()
    }
  })

  test('adds the allow-origin header to a real response from the web, and never `*`', async () => {
    const res = await caller()({ method: 'GET', path: '/health', origin: TEST_WEB_URL })
    expect(res.headers.get('access-control-allow-origin')).toBe(TEST_WEB_URL)
    expect(res.headers.get('access-control-allow-origin')).not.toBe('*')
  })
})

describe('problem bodies and no-store', () => {
  test('an invalid body answers 422 with errors[].path, an unknown route 404, both no-store', async () => {
    // /users needs a session in a workspace, so an invalid body goes to a route open to anyone: sign-up's own
    // validation is Better Auth's, the api's is the workspace create (a session only, no workspace yet).
    const call = caller()
    const cookie = await signIn(call, ada)
    const invalid = await call({ method: 'POST', path: '/workspaces', body: { name: 'x', slug: 'A' }, cookie })
    expect(invalid.status).toBe(422)
    expect(invalid.headers.get('content-type')).toStartWith('application/problem+json')
    expect(invalid.headers.get('cache-control')).toBe('no-store')
    expect(invalid.body).toMatchObject({ type: 'about:blank', title: 'Invalid request', status: 422 })
    const { errors } = invalid.body as { errors: { path: string[]; message: string }[] }
    expect(errors.length).toBeGreaterThan(0)
    expect(errors.map((error) => error.path)).toContainEqual(['slug'])
    expect(errors.every((error) => error.path.every((key) => typeof key === 'string'))).toBe(true)

    const missing = await caller()({ method: 'GET', path: '/nope' })
    expect(missing.status).toBe(404)
    expect(missing.headers.get('content-type')).toStartWith('application/problem+json')
    expect(missing.headers.get('cache-control')).toBe('no-store')
    expect(missing.body).toMatchObject({ status: 404 })
  })

  test('every kind of response is no-store: health, a session route, an auth route, the spec', async () => {
    const call = caller()
    const cookie = await signIn(call, ada)
    for (const req of [
      { method: 'GET', path: '/health' },
      { method: 'GET', path: '/me', cookie },
      { method: 'GET', path: '/me' },
      { method: 'GET', path: '/api/auth/get-session', cookie },
      { method: 'GET', path: '/openapi/json' },
    ]) {
      const res = await call(req)
      expect(res.headers.get('cache-control'), `${req.path} ${res.status}`).toBe('no-store')
    }
  })
})

describe('unexpected errors', () => {
  // The route throws errors that carry their own `code`: an R2 S3Error, a Postgres SQLSTATE, a socket error.
  const throwing = (error: Error) => {
    const app = createApiApp(
      { db, auth: createTestAuth(db), storage: null, adapters: createAdapters() },
      { webOrigin: TEST_WEB_URL },
    ).get('/boom', () => {
      throw error
    })
    return app.handle(new Request('http://localhost/boom'))
  }

  test.each(['AccessDenied', '23505', 'ECONNREFUSED', 'VALIDATION', 'PARSE', 'NOT_FOUND'])(
    'code %s answers the generic 500 problem',
    async (code) => {
      const res = await throwing(Object.assign(new Error('secret detail: bucket x key y'), { code }))
      expect(res.status).toBe(500)
      expect(res.headers.get('content-type')).toStartWith('application/problem+json')
      expect(res.headers.get('cache-control')).toBe('no-store')
      const text = await res.text()
      expect(JSON.parse(text)).toEqual({ type: 'about:blank', title: 'Internal server error', status: 500 })
      expect(text).not.toContain('secret detail')
    },
  )
})

describe('optional storage', () => {
  test('builds with storage null and answers /health', async () => {
    const config = { accountId: undefined, accessKeyId: undefined, secretAccessKey: undefined, bucket: undefined }
    const storage = createOptionalStorageClient(config)
    expect(storage).toBeNull()
    const res = await createCaller({ db, auth: createTestAuth(db), storage })({ method: 'GET', path: '/health' })
    expect(res.status).toBe(200)
    expect(res.body).toEqual({ status: 'ok' })
  })
})

describe('OpenAPI', () => {
  test('serves only the document by default: the UI is off', async () => {
    const call = caller()
    const spec = await call({ method: 'GET', path: '/openapi/json' })
    expect(spec.status).toBe(200)
    expect(Object.keys((spec.body as { paths: object }).paths)).toContain('/health')
    expect((await call({ method: 'GET', path: '/openapi' })).status).toBe(404)
  })

  test('serves the pinned UI when the env enables it', async () => {
    const call = createCaller({ db, auth: createTestAuth(db), storage: null }, { openapiUi: true })
    const ui = await call({ method: 'GET', path: '/openapi' })
    expect(ui.status).toBe(200)
    expect(ui.body).toContain('@scalar/api-reference@1.76.4')
    expect(ui.body).not.toContain('@latest')
  })
})

describe('sign-up and the session', () => {
  test('a valid sign-up answers a session cookie, and /me with it returns the user', async () => {
    const call = caller()
    const res = await signUp(call)
    expect(res.status).toBe(200)
    expect(res.headers.getSetCookie().join('\n')).toContain('better-auth.session_token=')
    const cookie = res.headers
      .getSetCookie()
      .map((entry) => entry.split(';')[0])
      .join('; ')
    const me = await call({ method: 'GET', path: '/me', cookie })
    expect(me.status).toBe(200)
    expect(me.body).toMatchObject({ name: ada.name, email: ada.email })
  })
})
