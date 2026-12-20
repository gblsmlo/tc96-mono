import { afterAll, afterEach, beforeAll, describe, expect, setSystemTime, test } from 'bun:test'
import { treaty } from '@elysia/eden'
import type { Auth } from '@tc96/auth-config'
import { eq } from 'drizzle-orm'
import { Elysia } from 'elysia'
import { z } from 'zod'
import { authPlugin, PROBLEM_CONTENT_TYPE, unauthorizedProblem, unauthorizedProblemSchema } from '../src'
import { sessions, users } from '@tc96/database/schemas'
import { createTestDb, type TestDb } from '@tc96/database/testing'
import { createTestAuth } from './test-auth'

// authPlugin inside a consumer's app, over PGlite and through `app.handle`: Better Auth's handler on /api/auth/*,
// the `auth` macro on a route of the app, and the app's own 404 everywhere else (port of tc96-mono's
// apps/api/test/auth.test.ts).

const privateResponse = {
  200: z.object({
    user: z.object({ id: z.string(), email: z.string() }),
    session: z.object({ id: z.string(), userId: z.string() }),
  }),
  401: unauthorizedProblemSchema,
}

// The consumer's app, reduced to what the plugin touches: a minimal onError that answers the app's own 404 in
// Problem Details (as tc96-mono's app.ts does), the plugin, and one private route that counts its calls.
const createApp = (auth: Auth) => {
  const calls = { private: 0 }
  const app = new Elysia()
    .onError(({ code, set, status }) => {
      if (code !== 'NOT_FOUND') return
      set.headers['content-type'] = PROBLEM_CONTENT_TYPE
      return status(404, { type: 'about:blank', title: 'Route not found', status: 404 })
    })
    .use(authPlugin(auth))
    .get(
      '/private',
      ({ user, session }) => {
        calls.private += 1
        return { user: { id: user.id, email: user.email }, session: { id: session.id, userId: session.userId } }
      },
      { auth: true, response: privateResponse },
    )
  return { app, calls }
}

type App = ReturnType<typeof createApp>['app']

const ada = { name: 'Ada Lovelace', email: 'ada@example.com', password: 'correct horse battery' }
const credentials = { email: ada.email, password: ada.password }

// Any instance: the test app, or one composed from modules.
const post = (app: Pick<App, 'handle'>, path: string, body: unknown) =>
  app.handle(
    new Request(`http://localhost${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: 'http://localhost:3000' },
      body: JSON.stringify(body),
    }),
  )

// The `name=value` pair of the session cookie, as a browser would send it back.
const sessionCookieOf = (res: Response) => {
  const cookie = res.headers.getSetCookie().find((value) => value.startsWith('better-auth.session_token='))
  if (!cookie) throw new Error(`setup: no session cookie (status ${res.status})`)
  return cookie
}

// Booting and migrating PGlite takes about 2.3 s alone (measured) and passed 5 s (bun's default) under a random-order
// run, so the hook and the test that build a database get a timeout of their own.
const DB_TIMEOUT = 30_000

// One database for the suite, with Ada signed up in the setup, so no test depends on another one running first.
let db: TestDb
let auth: Auth
beforeAll(async () => {
  db = await createTestDb()
  auth = createTestAuth(db)
  await auth.api.signUpEmail({ body: ada })
}, DB_TIMEOUT)
afterAll(() => db.$client.close())

describe('authPlugin: /api/auth/*', () => {
  test(
    'signs up a users row with id 1 and answers an HttpOnly session cookie',
    async () => {
      // A database of its own, so the first user is id 1 whatever the order of the tests.
      const own = await createTestDb()
      try {
        const { app } = createApp(createTestAuth(own))
        const res = await post(app, '/api/auth/sign-up/email', ada)
        expect(res.status).toBe(200)
        const cookie = sessionCookieOf(res)
        expect(cookie).toContain('HttpOnly')

        const [row] = await own.select().from(users).where(eq(users.email, ada.email))
        expect(row?.id).toBe(1)
      } finally {
        await own.$client.close()
      }
    },
    DB_TIMEOUT,
  )

  test('signs in with 200, and answers Better Auth 401 to a wrong password', async () => {
    const { app } = createApp(auth)
    const signedIn = await post(app, '/api/auth/sign-in/email', credentials)
    expect(signedIn.status).toBe(200)
    expect(sessionCookieOf(signedIn)).toContain('HttpOnly')

    const refused = await post(app, '/api/auth/sign-in/email', { email: ada.email, password: 'wrong password' })
    expect(refused.status).toBe(401)
    expect(refused.headers.getSetCookie()).toEqual([])
  })

  test('used in two modules, mounts a single /api/auth/* handler', async () => {
    // Two modules that each declare their dependency, as tc96-mono's route modules do. The plugin is deduplicated by
    // its name; a module with a `prefix` would register its own `/<prefix>/api/auth/*`, so these have none.
    const accounts = new Elysia().use(authPlugin(auth)).get('/accounts', ({ user }) => user.id, { auth: true })
    const billing = new Elysia().use(authPlugin(auth)).get('/billing', ({ user }) => user.id, { auth: true })
    const app = new Elysia().use(accounts).use(billing)

    expect(app.routes.map(({ method, path }) => `${method} ${path}`)).toEqual([
      'ALL /api/auth/*',
      'GET /accounts',
      'GET /billing',
    ])

    const res = await post(app, '/api/auth/sign-in/email', credentials)
    expect(res.status).toBe(200)
    const cookie = sessionCookieOf(res).split(';')[0] ?? ''
    for (const path of ['/accounts', '/billing']) {
      const signedIn = await app.handle(new Request(`http://localhost${path}`, { headers: { cookie } }))
      expect(await signedIn.text()).toBe('1')
      expect((await app.handle(new Request(`http://localhost${path}`))).status).toBe(401)
    }
  })
  test('under a module prefix, mounts its own handler there, and the macro still answers 401', async () => {
    // The caveat of the README: the prefix of a module applies to the plugin's route too.
    const root = new Elysia().use(authPlugin(auth)).get('/a', ({ user }) => user.id, { auth: true })
    const v1 = new Elysia({ prefix: '/v1' }).use(authPlugin(auth)).get('/a', ({ user }) => user.id, { auth: true })
    const app = new Elysia().use(root).use(v1)

    expect(app.routes.map(({ method, path }) => `${method} ${path}`)).toEqual([
      'ALL /api/auth/*',
      'GET /a',
      'ALL /v1/api/auth/*',
      'GET /v1/a',
    ])

    const res = await app.handle(new Request('http://localhost/v1/a'))
    expect(res.status).toBe(401)
    expect(res.headers.get('content-type')).toStartWith(PROBLEM_CONTENT_TYPE)
    expect(await res.json()).toEqual(unauthorizedProblem())
  })
})

describe('authPlugin: the renewed session cookie', () => {
  const DAY = 24 * 60 * 60 * 1000
  const MINUTE = 60 * 1000
  const signedInAt = new Date('2026-01-01T12:00:00Z')

  afterEach(() => {
    setSystemTime()
  })

  // Signs in at `signedInAt` and reads `/private` `elapsed` later, with the cookie the sign-in answered.
  const readAfter = async (elapsed: number) => {
    const { app } = createApp(auth)
    setSystemTime(signedInAt)
    const cookie = sessionCookieOf(await post(app, '/api/auth/sign-in/email', credentials)).split(';')[0] ?? ''
    const token = decodeURIComponent(cookie.split('=')[1] ?? '').split('.')[0] ?? ''
    setSystemTime(new Date(signedInAt.getTime() + elapsed))
    const res = await app.handle(new Request('http://localhost/private', { headers: { cookie } }))
    const [row] = await db.select().from(sessions).where(eq(sessions.token, token))
    return { res, expiresAt: row?.expiresAt }
  }

  test('a read 15 days and a minute after sign-in answers a new 30-day cookie with the route', async () => {
    const { res, expiresAt } = await readAfter(15 * DAY + MINUTE)

    expect(res.status).toBe(200)
    const renewed = res.headers.getSetCookie().find((value) => value.startsWith('better-auth.session_token='))
    expect(renewed).toContain('Max-Age=2592000')
    expect(expiresAt?.getTime()).toBe(signedInAt.getTime() + 15 * DAY + MINUTE + 30 * DAY)
  })

  test('a read a minute short of 15 days answers no cookie and keeps the expiry', async () => {
    const { res, expiresAt } = await readAfter(15 * DAY - MINUTE)

    expect(res.status).toBe(200)
    expect(res.headers.getSetCookie()).toEqual([])
    expect(expiresAt?.getTime()).toBe(signedInAt.getTime() + 30 * DAY)
  })
})

describe('authPlugin: the auth macro', () => {
  test('gives a route with { auth: true } the user, with a string id, and the session', async () => {
    const { app, calls } = createApp(auth)
    const cookie = sessionCookieOf(await post(app, '/api/auth/sign-in/email', credentials)).split(';')[0] ?? ''

    const res = await app.handle(new Request('http://localhost/private', { headers: { cookie } }))
    expect(res.status).toBe(200)
    const body = privateResponse[200].parse(await res.json())
    expect(body.user).toEqual({ id: '1', email: ada.email })
    expect(body.session.userId).toBe('1')
    expect(body.session.id).not.toBe('')
    expect(calls.private).toBe(1)
  })

  test('answers 401 in Problem Details without a session, and never runs the handler', async () => {
    const { app, calls } = createApp(auth)

    const res = await app.handle(new Request('http://localhost/private'))
    expect(res.status).toBe(401)
    expect(res.headers.get('content-type')).toStartWith(PROBLEM_CONTENT_TYPE)
    expect(await res.json()).toEqual({ type: 'about:blank', title: 'Unauthorized', status: 401 })
    // Waived on purpose (README, Decisions): a session cookie fits no IANA auth scheme.
    expect(res.headers.has('www-authenticate')).toBe(false)

    const forged = await app.handle(
      new Request('http://localhost/private', { headers: { cookie: 'better-auth.session_token=forged.value' } }),
    )
    expect(forged.status).toBe(401)
    expect(calls.private).toBe(0)
  })

  test('answers 401 before validating, so a caller without a session never sees a 422', async () => {
    let calls = 0
    const app = new Elysia().use(authPlugin(auth)).post(
      '/private',
      ({ body }) => {
        calls += 1
        return body
      },
      { auth: true, body: z.object({ name: z.string() }) },
    )

    for (const body of [undefined, '{}']) {
      const res = await app.handle(
        new Request('http://localhost/private', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body,
        }),
      )
      expect(res.status).toBe(401)
      expect(res.headers.get('content-type')).toStartWith(PROBLEM_CONTENT_TYPE)
      expect(await res.json()).toEqual(unauthorizedProblem())
    }

    // Parsing comes before the macro: a body that is not JSON answers 400 even without a session.
    const malformed = await app.handle(
      new Request('http://localhost/private', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: '{not json',
      }),
    )
    expect(malformed.status).toBe(400)

    // With a session, validation runs as before: the same body answers 422.
    const cookie = sessionCookieOf(await post(app, '/api/auth/sign-in/email', credentials)).split(';')[0] ?? ''
    const invalid = await app.handle(
      new Request('http://localhost/private', {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie },
        body: '{}',
      }),
    )
    expect(invalid.status).toBe(422)
    expect(calls).toBe(0)
  })

  test('reads the session once on a route with { auth: true }, and never on a public route', async () => {
    const real = await auth.api.getSession({
      headers: new Headers({
        cookie:
          sessionCookieOf(await post(createApp(auth).app, '/api/auth/sign-in/email', credentials)).split(';')[0] ?? '',
      }),
    })
    let calls = 0
    const counting = {
      handler: auth.handler,
      api: {
        getSession: async () => {
          calls += 1
          return { headers: new Headers(), response: real }
        },
      },
    } as unknown as Auth
    const app = new Elysia()
      .use(authPlugin(counting))
      .get('/private', ({ user }) => user.id, { auth: true })
      .get('/public', () => 'ok')

    expect(await (await app.handle(new Request('http://localhost/private'))).text()).toBe('1')
    expect(calls).toBe(1)
    expect(await (await app.handle(new Request('http://localhost/public'))).text()).toBe('ok')
    expect(calls).toBe(1)
  })

  test('a session store that fails answers 500, never the handler and never a 401', async () => {
    let handled = 0
    const failing = {
      handler: auth.handler,
      api: {
        getSession: async () => {
          throw new Error('session store down')
        },
      },
    } as unknown as Auth
    const app = new Elysia().use(authPlugin(failing)).get(
      '/private',
      () => {
        handled += 1
        return 'ok'
      },
      { auth: true },
    )

    const res = await app.handle(new Request('http://localhost/private'))
    expect(res.status).toBe(500)
    expect(handled).toBe(0)
  })

  test('declares the 401 so Eden reads it typed', async () => {
    const { app } = createApp(auth)
    const { data, error, status } = await treaty(app).private.get()
    expect(status).toBe(401)
    expect(data).toBeNull()
    expect(error?.status).toBe(401)
    if (error?.status !== 401) throw new Error('expected a 401')
    expect(error.value).toEqual(unauthorizedProblem())
  })
})

describe('authPlugin: routes it does not own', () => {
  test('leaves an unknown route to the app: its 404 in Problem Details, not Better Auth', async () => {
    const { app } = createApp(auth)
    const res = await app.handle(new Request('http://localhost/nope'))
    expect(res.status).toBe(404)
    expect(res.headers.get('content-type')).toStartWith(PROBLEM_CONTENT_TYPE)
    expect(await res.json()).toEqual({ type: 'about:blank', title: 'Route not found', status: 404 })
  })
})

describe('unauthorizedProblem', () => {
  test('is the body its schema accepts, and the schema refuses any other status or title', () => {
    expect(unauthorizedProblemSchema.parse(unauthorizedProblem())).toEqual(unauthorizedProblem())
    expect(unauthorizedProblemSchema.safeParse({ ...unauthorizedProblem(), status: 403 }).success).toBe(false)
    expect(unauthorizedProblemSchema.safeParse({ ...unauthorizedProblem(), title: 'Forbidden' }).success).toBe(false)
    expect(PROBLEM_CONTENT_TYPE).toBe('application/problem+json')
  })
})
