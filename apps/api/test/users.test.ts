import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'bun:test'
import { treaty } from '@elysia/eden'
import { userResponse } from '@tc96/users'
import { sql } from 'drizzle-orm'
import { createApiApp } from '../src/app'
import { createTestDb } from '@tc96/database/testing'
import { createTestAuth, TEST_WEB_URL } from './test-auth'

// The whole api in-process: the app on PGlite, migrated by @tc96/database, called through Eden with
// no network and no port. The same client type the admin uses.

let db: Awaited<ReturnType<typeof createTestDb>>
beforeAll(async () => {
  db = await createTestDb()
})
beforeEach(async () => {
  await db.execute(sql`truncate table users restart identity cascade`)
})
afterAll(() => db.$client.close())

const app = () => createApiApp({ db, auth: createTestAuth(db), storage: null }, { webOrigin: TEST_WEB_URL })
const api = () => treaty(app())
const raw = (path: string, init?: RequestInit) => app().handle(new Request(`http://localhost${path}`, init))
const ada = { name: 'Ada Lovelace', email: 'ada@example.com' }

// Users are created the one way the api offers: signing up through Better Auth.
const signUp = async (user: { name: string; email: string }) => {
  const res = await raw('/api/auth/sign-up/email', {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: 'http://localhost:3000' },
    body: JSON.stringify({ ...user, password: 'correct horse battery' }),
  })
  if (res.status !== 200) throw new Error(`setup: sign-up answered ${res.status}`)
}

describe('creating a user', () => {
  test('is not a route of /users: Better Auth creates every user, with an account', async () => {
    const res = await raw('/users', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(ada),
    })
    expect(res.status).toBe(404)
    expect(res.headers.get('content-type')).toStartWith('application/problem+json')
  })
})

describe('GET /users', () => {
  test('answers a page, in id order, with the total and whether more follow', async () => {
    for (const n of [1, 2, 3]) await signUp({ name: `User ${n}`, email: `u${n}@example.com` })
    const { data } = await api().users.get({ query: { limit: 2, offset: 0 } })
    expect(data?.items.map((user) => user.name)).toEqual(['User 1', 'User 2'])
    expect(data).toMatchObject({ total: 3, hasMore: true })
  })

  test('refuses a bad query with a 422', async () => {
    expect((await raw('/users?limit=0')).status).toBe(422)
  })
})

describe('GET, PATCH and DELETE /users/:id', () => {
  test('reads, changes and removes one user, and answers 404 once it is gone', async () => {
    await signUp(ada)
    expect((await api().users({ id: 1 }).get()).data).toMatchObject(ada)
    expect((await api().users({ id: 1 }).patch({ name: 'Ada King' })).data).toMatchObject({ name: 'Ada King' })
    expect((await api().users({ id: 1 }).patch({})).status).toBe(422)
    expect((await api().users({ id: 1 }).delete()).status).toBe(204)
    expect((await api().users({ id: 1 }).get()).status).toBe(404)
  })

  test('answers 409 for an email in use, and 422 for a field the caller may not set or a bad id', async () => {
    await signUp(ada)
    await signUp({ name: 'Grace Hopper', email: 'grace@example.com' })
    expect((await api().users({ id: 2 }).patch({ email: ada.email })).status).toBe(409)
    const res = await raw('/users/2', {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ emailVerified: true }),
    })
    expect(res.status).toBe(422)
    expect(res.headers.get('content-type')).toStartWith('application/problem+json')
    expect((await raw('/users/abc')).status).toBe(422)
  })

  test('sends dates as ISO strings, which Eden reads back as Date, the type the contract declares', async () => {
    await signUp(ada)
    const json = (await (await raw('/users/1')).json()) as { createdAt: unknown }
    expect(json.createdAt).toBeString()
    expect(new Date(json.createdAt as string).toISOString()).toBe(json.createdAt as string)
    expect((await api().users({ id: 1 }).get()).data?.createdAt).toBeInstanceOf(Date)
  })

  test('answers only the public fields', async () => {
    await signUp(ada)
    const body = (await (await raw('/users/1')).json()) as object
    expect(Object.keys(body).sort()).toEqual(Object.keys(userResponse.shape).sort())
  })
})

describe('GET /health', () => {
  test('is ok', async () => {
    expect((await api().health.get()).data).toEqual({ status: 'ok' })
  })
})
