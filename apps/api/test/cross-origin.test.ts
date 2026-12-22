import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'bun:test'
import { createTestDb } from '@tc96/database/testing'
import { sql } from 'drizzle-orm'
import { createApiApp } from '../src/app'
import {
  createOrganization,
  createTestAuth,
  operator,
  signedInCookie,
  testAllowedOrigins,
  testOrigins,
} from './test-auth'

// Who may call the api from a browser, through the whole app: CORS only for the web and the admin, and a mutation
// from any other Origin refused before it changes anything, Better Auth's routes included. `bun test` runs with
// NODE_ENV=test, where Better Auth skips its own origin check: every refusal below is the api's own.

const FOREIGN = 'https://evil.example'

let db: Awaited<ReturnType<typeof createTestDb>>
let cookie: string
beforeAll(async () => {
  db = await createTestDb()
})
beforeEach(async () => {
  await db.execute(sql`truncate table users, organizations restart identity cascade`)
  cookie = await signedInCookie(app())
  await createOrganization(app(), cookie, 'operators')
})
afterAll(() => db.$client.close())

const app = () => createApiApp({ db, allowedOrigins: testAllowedOrigins, auth: createTestAuth(db), log: () => {} })

const call = (path: string, init: { method?: string; headers?: Record<string, string>; body?: unknown } = {}) =>
  app().handle(
    new Request(`http://localhost${path}`, {
      method: init.method ?? 'GET',
      headers: {
        ...(init.body !== undefined && { 'content-type': 'application/json' }),
        ...init.headers,
      },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    }),
  )

const preflight = (path: string, origin: string) =>
  call(path, {
    method: 'OPTIONS',
    headers: { origin, 'access-control-request-method': 'POST', 'access-control-request-headers': 'content-type' },
  })

const corsOf = (res: Response) => ({
  origin: res.headers.get('access-control-allow-origin'),
  credentials: res.headers.get('access-control-allow-credentials'),
})

const expectForbiddenOrigin = async (res: Response) => {
  expect(res.status).toBe(403)
  expect(res.headers.get('content-type')).toStartWith('application/problem+json')
  expect(await res.json()).toEqual({
    type: 'about:blank',
    title: 'Forbidden',
    status: 403,
    code: 'FORBIDDEN_ORIGIN',
    detail: 'Origin not allowed',
  })
  expect(corsOf(res)).toEqual({ origin: null, credentials: null })
}

const count = async (table: 'users' | 'tasks' | 'sessions') =>
  Number((await db.execute<{ n: number }>(sql`select count(*)::int as n from ${sql.identifier(table)}`)).rows[0]?.n)

describe('CORS', () => {
  test.each([
    ['the web', testOrigins.web],
    ['the admin', testOrigins.admin],
  ])(
    'a preflight from %s gets that origin with credentials, the methods and the content-type header',
    async (_, origin) => {
      for (const path of ['/tasks', '/api/auth/sign-up/email']) {
        const res = await preflight(path, origin)
        expect({ path, status: res.status }).toEqual({ path, status: 204 })
        expect(corsOf(res)).toEqual({ origin, credentials: 'true' })
        expect(res.headers.get('access-control-allow-methods')).toContain('PATCH')
        expect(res.headers.get('access-control-allow-headers')).toBe('content-type')
      }
    },
  )

  test('a preflight from any other origin gets no CORS header, so the browser never sends the request', async () => {
    for (const origin of [FOREIGN, 'null', 'http://localhost:3001', 'https://localhost:3000']) {
      const res = await preflight('/api/auth/sign-up/email', origin)
      expect({ origin, cors: corsOf(res) }).toEqual({ origin, cors: { origin: null, credentials: null } })
      expect(res.headers.get('access-control-allow-methods')).toBeNull()
    }
  })

  test('a signed-in read from the web or the admin carries the CORS headers, and varies by Origin', async () => {
    for (const origin of [testOrigins.web, testOrigins.admin]) {
      const res = await call('/me', { headers: { origin, cookie } })
      expect(res.status).toBe(200)
      expect(corsOf(res)).toEqual({ origin, credentials: 'true' })
      expect(res.headers.get('vary')).toContain('Origin')
    }
  })

  test('a read from a foreign origin is answered without CORS headers: the browser keeps it from the page', async () => {
    const res = await call('/me', { headers: { origin: FOREIGN, cookie } })
    expect(res.status).toBe(200)
    expect(corsOf(res)).toEqual({ origin: null, credentials: null })
  })
})

describe('a mutation from a foreign Origin', () => {
  test('a sign-up is refused, and no account is created', async () => {
    const before = await count('users')
    const res = await call('/api/auth/sign-up/email', {
      method: 'POST',
      headers: { origin: FOREIGN },
      body: { name: 'Mallory', email: 'mallory@example.com', password: 'correct horse battery' },
    })
    await expectForbiddenOrigin(res)
    expect(await count('users')).toBe(before)
  })

  test('a sign-in with the right password is refused, and opens no session', async () => {
    const before = await count('sessions')
    const res = await call('/api/auth/sign-in/email', {
      method: 'POST',
      headers: { origin: FOREIGN },
      body: { email: operator.email, password: operator.password },
    })
    await expectForbiddenOrigin(res)
    expect(res.headers.getSetCookie()).toEqual([])
    expect(await count('sessions')).toBe(before)
  })

  test('a sign-out with the session cookie is refused, and the session still answers GET /me', async () => {
    await expectForbiddenOrigin(
      await call('/api/auth/sign-out', { method: 'POST', headers: { origin: FOREIGN, cookie } }),
    )
    expect((await call('/me', { headers: { cookie } })).status).toBe(200)
  })

  test('POST /tasks with the session is refused, and no task is created', async () => {
    await expectForbiddenOrigin(
      await call('/tasks', { method: 'POST', headers: { origin: FOREIGN, cookie }, body: { title: 'Planted' } }),
    )
    expect(await count('tasks')).toBe(0)
  })

  test('PATCH /tasks/:id with the session is refused, and the task is unchanged', async () => {
    expect((await call('/tasks', { method: 'POST', headers: { cookie }, body: { title: 'Mine' } })).status).toBe(201)
    await expectForbiddenOrigin(
      await call('/tasks/1', { method: 'PATCH', headers: { origin: FOREIGN, cookie }, body: { title: 'Defaced' } }),
    )
    expect(await (await call('/tasks/1', { headers: { cookie } })).json()).toMatchObject({
      title: 'Mine',
      completed: false,
    })
  })

  test('PATCH and DELETE /users/:id with the session are refused, and the member is unchanged', async () => {
    const added = await call('/users', {
      method: 'POST',
      headers: { cookie },
      body: { name: 'Ada', email: 'ada@example.com' },
    })
    expect(added.status).toBe(201)
    const { id } = (await added.json()) as { id: number }

    await expectForbiddenOrigin(
      await call(`/users/${id}`, { method: 'PATCH', headers: { origin: FOREIGN, cookie }, body: { name: 'Defaced' } }),
    )
    await expectForbiddenOrigin(await call(`/users/${id}`, { method: 'DELETE', headers: { origin: FOREIGN, cookie } }))
    const member = await call(`/users/${id}`, { headers: { cookie } })
    expect(member.status).toBe(200)
    expect(await member.json()).toMatchObject({ id, name: 'Ada' })
  })

  test('is refused before the session, the parse and the validation: no 401, 400 or 422 tells it more', async () => {
    const malformed = await app().handle(
      new Request('http://localhost/tasks', {
        method: 'POST',
        headers: { origin: FOREIGN, 'content-type': 'application/json' },
        body: '{not json',
      }),
    )
    await expectForbiddenOrigin(malformed)
    await expectForbiddenOrigin(
      await call('/tasks', { method: 'POST', headers: { origin: FOREIGN }, body: { title: '' } }),
    )
  })

  test('is refused with NODE_ENV=test, where Better Auth skips its own origin check', async () => {
    expect(process.env.NODE_ENV).toBe('test')
    await expectForbiddenOrigin(
      await call('/api/auth/sign-up/email', {
        method: 'POST',
        headers: { origin: FOREIGN },
        body: { name: 'Eve', email: 'eve@example.com', password: 'correct horse battery' },
      }),
    )
  })
})

describe('a mutation the check lets through', () => {
  test('from the web or the admin, with the session, creates the task', async () => {
    for (const origin of [testOrigins.web, testOrigins.admin])
      expect(
        (await call('/tasks', { method: 'POST', headers: { origin, cookie }, body: { title: origin } })).status,
      ).toBe(201)
    expect(await count('tasks')).toBe(2)
  })

  test("with no Origin, as the admin's server functions call the api with the visitor's cookie", async () => {
    const res = await call('/tasks', { method: 'POST', headers: { cookie }, body: { title: 'From the admin server' } })
    expect(res.status).toBe(201)
    expect(corsOf(res)).toEqual({ origin: null, credentials: null })
  })
})
