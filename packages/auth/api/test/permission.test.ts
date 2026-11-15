import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { treaty } from '@elysia/eden'
import type { Auth } from '@tc96/auth-config'
import { createTestDb, type TestDb } from '@tc96/database/testing'
import { Elysia } from 'elysia'
import { z } from 'zod'
import {
  authPlugin,
  FORBIDDEN_REASONS,
  forbiddenProblem,
  forbiddenProblemSchema,
  PROBLEM_CONTENT_TYPE,
  unauthorizedProblem,
  unauthorizedProblemSchema,
} from '../src'
import { createTestAuth } from './test-auth'

// The permission macro (AUTHZ-01) inside a consumer's app, over PGlite and through `app.handle`: the role of the
// caller in the session's active organization decides, as `createAuth` builds it from @tc96/auth-schemas/access.

const createApp = (auth: Auth) => {
  const calls = { list: 0, update: 0 }
  const app = new Elysia()
    .use(authPlugin(auth))
    .get(
      '/users',
      ({ user, organizationId }) => {
        calls.list += 1
        return { userId: user.id, organizationId }
      },
      {
        permission: { resource: 'user', action: 'list' },
        response: {
          200: z.object({ userId: z.string(), organizationId: z.number() }),
          401: unauthorizedProblemSchema,
          403: forbiddenProblemSchema,
        },
      },
    )
    .patch(
      '/users/:id',
      ({ body }) => {
        calls.update += 1
        return body
      },
      { permission: { resource: 'user', action: 'update' }, body: z.object({ name: z.string().min(1) }) },
    )
  return { app, calls }
}

const account = (name: string) => ({
  name,
  email: `${name.toLowerCase()}@example.com`,
  password: 'correct horse battery',
})
const owner = account('Olivia')
const admin = account('Adam')
const member = account('Mia')
const loner = account('Lou')
const leaver = account('Leo')

const DB_TIMEOUT = 30_000

let db: TestDb
let auth: Auth
let organizationId: string
const ids: Record<string, string> = {}

// Signs in through the app, as a browser would: a new session, which activates the user's oldest organization.
const cookieOf = async (app: Pick<Elysia, 'handle'>, { email, password }: { email: string; password: string }) => {
  const res = await app.handle(
    new Request('http://localhost/api/auth/sign-in/email', {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: 'http://localhost:3000' },
      body: JSON.stringify({ email, password }),
    }),
  )
  const cookie = res.headers.getSetCookie().find((value) => value.startsWith('better-auth.session_token='))
  if (!cookie) throw new Error(`setup: no session cookie for ${email} (status ${res.status})`)
  return cookie.split(';')[0] ?? ''
}

beforeAll(async () => {
  db = await createTestDb()
  auth = createTestAuth(db)
  for (const person of [owner, admin, member, loner, leaver])
    ids[person.email] = (await auth.api.signUpEmail({ body: person })).user.id
  const created = await auth.api.createOrganization({
    body: { name: 'Lovelace Ltd', slug: 'lovelace', userId: ids[owner.email] },
  })
  organizationId = String(created?.id)
  for (const [person, role] of [
    [admin, 'admin'],
    [member, 'member'],
    [leaver, 'admin'],
  ] as const)
    await auth.api.addMember({ body: { userId: ids[person.email] ?? '', role, organizationId } })
}, DB_TIMEOUT)
afterAll(() => db.$client.close())

const get = (app: Pick<Elysia, 'handle'>, cookie?: string) =>
  app.handle(new Request('http://localhost/users', { headers: cookie ? { cookie } : {} }))

describe('authPlugin: the permission macro', () => {
  test('lets an owner and an admin through, with the user and the active organization as a number', async () => {
    const { app, calls } = createApp(auth)
    for (const person of [owner, admin]) {
      const res = await get(app, await cookieOf(app, person))
      expect({ email: person.email, status: res.status }).toEqual({ email: person.email, status: 200 })
      expect(await res.json()).toEqual({ userId: ids[person.email], organizationId: Number(organizationId) })
    }
    expect(calls.list).toBe(2)
  })

  test('answers 403 in Problem Details to a member, whose role lacks the grant, and never runs the handler', async () => {
    const { app, calls } = createApp(auth)
    const res = await get(app, await cookieOf(app, member))
    expect(res.status).toBe(403)
    expect(res.headers.get('content-type')).toStartWith(PROBLEM_CONTENT_TYPE)
    expect(await res.json()).toEqual(forbiddenProblem({ reason: 'missing-permission', permission: 'user:list' }))
    expect(calls.list).toBe(0)
  })

  test('answers 403 to a session without an active organization', async () => {
    const { app, calls } = createApp(auth)
    const res = await get(app, await cookieOf(app, loner))
    expect(res.status).toBe(403)
    expect(res.headers.get('content-type')).toStartWith(PROBLEM_CONTENT_TYPE)
    expect(await res.json()).toEqual(forbiddenProblem({ reason: 'no-organization' }))
    expect(calls.list).toBe(0)
  })

  test('answers 401 without a session, as the auth macro does', async () => {
    const { app, calls } = createApp(auth)
    for (const cookie of [undefined, 'better-auth.session_token=forged.value']) {
      const res = await get(app, cookie)
      expect(res.status).toBe(401)
      expect(res.headers.get('content-type')).toStartWith(PROBLEM_CONTENT_TYPE)
      expect(await res.json()).toEqual(unauthorizedProblem())
    }
    expect(calls.list).toBe(0)
  })

  test('answers 401 and 403 before validating, so neither caller sees a 422', async () => {
    const { app, calls } = createApp(auth)
    const patch = (cookie?: string) =>
      app.handle(
        new Request('http://localhost/users/1', {
          method: 'PATCH',
          headers: { 'content-type': 'application/json', ...(cookie && { cookie }) },
          body: '{}',
        }),
      )
    expect((await patch()).status).toBe(401)
    expect((await patch(await cookieOf(app, member))).status).toBe(403)
    // With the permission, validation runs as before.
    expect((await patch(await cookieOf(app, admin))).status).toBe(422)
    expect(calls.update).toBe(0)
  })

  test('answers 403 to a session whose user has left the active organization', async () => {
    const { app, calls } = createApp(auth)
    const cookie = await cookieOf(app, leaver)
    expect((await get(app, cookie)).status).toBe(200)

    await auth.api.removeMember({
      body: { memberIdOrEmail: leaver.email, organizationId },
      headers: new Headers({ cookie: await cookieOf(app, owner) }),
    })
    const res = await get(app, cookie)
    expect(res.status).toBe(403)
    expect(await res.json()).toEqual(forbiddenProblem({ reason: 'missing-permission', permission: 'user:list' }))
    expect(calls.list).toBe(1)
  })

  // The real session, and a hasPermission that answers `status`: what Better Auth does in a race the real database
  // cannot set up in a test (the active organization deleted between the session read and the check).
  const answering = (status: number) => {
    let handled = 0
    const fake = {
      handler: auth.handler,
      api: { getSession: auth.api.getSession, hasPermission: async () => new Response('{}', { status }) },
    } as unknown as Auth
    const app = new Elysia().use(authPlugin(fake)).get(
      '/users',
      () => {
        handled += 1
        return 'ok'
      },
      { permission: { resource: 'user', action: 'list' } },
    )
    return { app, handled: () => handled }
  }

  test("maps Better Auth's 400 (no active organization any more) to 403 no-organization", async () => {
    const { app, handled } = answering(400)
    const res = await get(app, await cookieOf(createApp(auth).app, admin))
    expect(res.status).toBe(403)
    expect(res.headers.get('content-type')).toStartWith(PROBLEM_CONTENT_TYPE)
    expect(await res.json()).toEqual(forbiddenProblem({ reason: 'no-organization' }))
    expect(handled()).toBe(0)
  })

  test('a permission check that fails otherwise answers 500, never the handler and never a 403', async () => {
    const { app, handled } = answering(500)
    const res = await get(app, await cookieOf(createApp(auth).app, admin))
    expect(res.status).toBe(500)
    expect(handled()).toBe(0)
  })

  test('declares the 403 so Eden reads it typed', async () => {
    const { app } = createApp(auth)
    const { data, error, status } = await treaty(app, { headers: { cookie: await cookieOf(app, member) } }).users.get()
    expect(status).toBe(403)
    expect(data).toBeNull()
    if (error?.status !== 403) throw new Error('expected a 403')
    expect(error.value).toEqual(forbiddenProblem({ reason: 'missing-permission', permission: 'user:list' }))
  })
})

describe('forbiddenProblem', () => {
  test('carries a machine-readable reason next to the detail', () => {
    expect(forbiddenProblem({ reason: 'no-organization' })).toEqual({
      type: 'about:blank',
      title: 'Forbidden',
      status: 403,
      reason: 'no-organization',
      detail: 'No active organization',
    })
    expect(forbiddenProblem({ reason: 'missing-permission', permission: 'user:delete' })).toEqual({
      type: 'about:blank',
      title: 'Forbidden',
      status: 403,
      reason: 'missing-permission',
      detail: 'Missing permission user:delete',
    })
    expect(FORBIDDEN_REASONS).toEqual(['no-organization', 'missing-permission'])
  })

  test('is the body its schema accepts, and the schema refuses any other status, title, reason or detail', () => {
    const bodies = [
      forbiddenProblem({ reason: 'no-organization' }),
      forbiddenProblem({ reason: 'missing-permission', permission: 'user:delete' }),
    ]
    for (const body of bodies) expect(forbiddenProblemSchema.parse(body)).toEqual(body)
    const body = forbiddenProblem({ reason: 'no-organization' })
    expect(forbiddenProblemSchema.safeParse({ ...body, status: 401 }).success).toBe(false)
    expect(forbiddenProblemSchema.safeParse({ ...body, title: 'Unauthorized' }).success).toBe(false)
    expect(forbiddenProblemSchema.safeParse({ ...body, detail: 'the cookie expired' }).success).toBe(false)
    expect(forbiddenProblemSchema.safeParse({ ...body, reason: 'expired' }).success).toBe(false)
    // The reason and the detail travel together.
    expect(forbiddenProblemSchema.safeParse({ ...body, reason: 'missing-permission' }).success).toBe(false)
  })
})
