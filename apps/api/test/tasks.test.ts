import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'bun:test'
import { treaty } from '@elysia/eden'
import { taskResponse } from '@tc96/tasks'
import { sql } from 'drizzle-orm'
import { createApiApp } from '../src/app'
import { createTestDb } from '@tc96/database/testing'
import { createOrganization, createTestAuth, signedInCookie, signInCookie, testAllowedOrigins } from './test-auth'

// The tasks routes in-process, through Eden, as the admin calls them (TASKS-01). Every test runs signed in as
// `operator`, owner of the organization it creates, active in its session. PGlite runs these as a superuser, so the
// RLS policy is not what isolates the organizations here: the repository's own filter is. The policy itself is
// proved in packages/core/tasks/test/repository.test.ts, as the application role.

let db: Awaited<ReturnType<typeof createTestDb>>
let cookie: string
let organizationId: string
beforeAll(async () => {
  db = await createTestDb()
})
beforeEach(async () => {
  await db.execute(sql`truncate table users, organizations restart identity cascade`)
  cookie = await signedInCookie(app())
  organizationId = await createOrganization(app(), cookie, 'operators')
})
afterAll(() => db.$client.close())

const app = () => createApiApp({ db, allowedOrigins: testAllowedOrigins, auth: createTestAuth(db), log: () => {} })
const api = () => treaty(app(), { headers: { cookie } })
const raw = (path: string, init: RequestInit = {}) =>
  app().handle(new Request(`http://localhost${path}`, { ...init, headers: { ...init.headers, cookie } }))
const page = { query: { limit: 20, offset: 0 } }
const ada = { name: 'Ada Lovelace', email: 'ada@example.com', password: 'x'.repeat(12) }

describe('POST /tasks', () => {
  test('creates with 201 and a Location, trims the title, and answers only the public fields', async () => {
    const res = await raw('/tasks', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ title: '  Write the spec  ' }),
    })
    expect(res.status).toBe(201)
    expect(res.headers.get('location')).toBe('/tasks/1')
    const body = (await res.json()) as Record<string, unknown>
    expect(body).toMatchObject({ id: 1, title: 'Write the spec', completed: false })
    expect(Object.keys(body).sort()).toEqual(Object.keys(taskResponse.shape).sort())
    expect(body).not.toHaveProperty('organizationId')
  })

  test('answers 422 for an empty, blank or too long title, and for a field the caller may not set', async () => {
    for (const body of [{ title: '' }, { title: '   ' }, { title: 'x'.repeat(201) }, { title: 'Ok', completed: true }])
      expect((await api().tasks.post(body as { title: string })).status).toBe(422)
    expect((await api().tasks.get(page)).data?.total).toBe(0)
  })
})

describe('GET /tasks and PATCH /tasks/:id', () => {
  test('lists the tasks oldest first, marks one done and renames it', async () => {
    await api().tasks.post({ title: 'First' })
    await api().tasks.post({ title: 'Second' })
    const listed = await api().tasks.get(page)
    expect(listed.data?.items.map((task) => task.title)).toEqual(['First', 'Second'])
    expect(listed.data).toMatchObject({ total: 2, hasMore: false })

    const done = await api().tasks({ id: 1 }).patch({ completed: true })
    expect(done.status).toBe(200)
    expect(done.data).toMatchObject({ id: 1, title: 'First', completed: true })
    expect((await api().tasks({ id: 1 }).patch({ title: 'First, renamed' })).data).toMatchObject({
      title: 'First, renamed',
      completed: true,
    })
  })

  test('PATCH answers 422 for an empty body and 404 for an unknown task', async () => {
    await api().tasks.post({ title: 'First' })
    expect((await api().tasks({ id: 1 }).patch({})).status).toBe(422)
    expect((await api().tasks({ id: 99 }).patch({ completed: true })).status).toBe(404)
  })

  test('GET /tasks/:id answers the task with its public fields, and 404 for an unknown one', async () => {
    await api().tasks.post({ title: 'First' })
    const read = await api().tasks({ id: 1 }).get()
    expect(read.status).toBe(200)
    expect(read.data).toMatchObject({ id: 1, title: 'First', completed: false })
    expect(Object.keys(read.data ?? {}).sort()).toEqual(Object.keys(taskResponse.shape).sort())
    expect((await api().tasks({ id: 99 }).get()).status).toBe(404)
  })
})

describe('TASKS-01: every role works on the tasks of its active organization, and only of it', () => {
  test('a member and an admin of the organization list, create and complete its tasks', async () => {
    await api().tasks.post({ title: 'Of the owner' })
    for (const [role, email] of [
      ['member', 'member@example.com'],
      ['admin', 'admin@example.com'],
    ] as const) {
      const account = { ...ada, email }
      const auth = createTestAuth(db)
      const { user } = await auth.api.signUpEmail({ body: account })
      await auth.api.addMember({ body: { userId: user.id, role, organizationId } })
      const asRole = treaty(app(), { headers: { cookie: await signInCookie(app(), account) } })

      const created = await asRole.tasks.post({ title: `Of the ${role}` })
      expect({ role, status: created.status }).toEqual({ role, status: 201 })
      expect((await asRole.tasks({ id: 1 }).patch({ completed: true })).status).toBe(200)
      expect((await asRole.tasks.get(page)).data?.items.map((task) => task.title)).toContain('Of the owner')
    }
  })

  test('another organization sees none of these tasks, and PATCH on one answers 404 and changes nothing', async () => {
    await api().tasks.post({ title: 'Of the operators' })
    const otherCookie = await signedInCookie(app(), ada)
    await createOrganization(app(), otherCookie, 'others')
    const asOther = treaty(app(), { headers: { cookie: otherCookie } })

    expect((await asOther.tasks.get(page)).data).toEqual({ items: [], total: 0, hasMore: false })
    expect((await asOther.tasks({ id: 1 }).get()).status).toBe(404)
    expect((await asOther.tasks({ id: 1 }).patch({ completed: true })).status).toBe(404)
    expect((await api().tasks.get(page)).data?.items[0]).toMatchObject({ id: 1, completed: false })
  })

  test('a session with no active organization gets 403 with its reason, before the body is validated', async () => {
    const lonely = treaty(app(), { headers: { cookie: await signedInCookie(app(), ada) } })
    const refused = await lonely.tasks.post({ title: '' })
    expect(refused.status).toBe(403)
    expect(refused.error?.value).toMatchObject({ status: 403, reason: 'no-organization' })
  })
})
