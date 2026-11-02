import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'bun:test'
import { members, organizations, users } from '@tc96/database/schemas'
import { createTestDb } from '@tc96/database/testing'
import { eq, sql } from 'drizzle-orm'
import { type Caller, createCaller, signIn } from './caller'
import { createTestAuth } from './test-auth'

// The tasks and checklist routes in-process on PGlite: real sessions, memberships written straight into the tables.

let db: Awaited<ReturnType<typeof createTestDb>>
let call: Caller
beforeAll(async () => {
  db = await createTestDb()
})
beforeEach(async () => {
  await db.execute(sql`truncate table users, organizations restart identity cascade`)
  call = createCaller({ db, auth: createTestAuth(db), storage: null })
})
afterAll(() => db.$client.close())

type Person = { id: number; cookie: string }
const person = async (label: string): Promise<Person> => {
  const email = `${label}@example.com`
  const cookie = await signIn(call, { name: `Person ${label}`, email, password: 'correct horse battery' })
  const [row] = await db.select({ id: users.id }).from(users).where(eq(users.email, email))
  if (!row) throw new Error('setup: user')
  return { id: row.id, cookie }
}
const workspace = async (slug: string, ...who: Person[]) => {
  const [row] = await db
    .insert(organizations)
    .values({ name: `Workspace ${slug}`, slug })
    .returning()
  if (!row) throw new Error('setup: organization')
  for (const [index, member] of who.entries()) {
    await db
      .insert(members)
      .values({ organizationId: row.id, userId: member.id, role: index === 0 ? 'owner' : 'member' })
  }
  return row.id
}

const get = (path: string, who?: Person) => call({ method: 'GET', path, cookie: who?.cookie })
const send = (method: string, path: string, who: Person, body?: unknown) =>
  call({ method, path, cookie: who.cookie, body })

// Ada (creator), Bob (member), Cy (member) in one workspace; Eve in another.
const setup = async () => {
  const [ada, bob, cy, eve] = [await person('ada'), await person('bob'), await person('cy'), await person('eve')] as [
    Person,
    Person,
    Person,
    Person,
  ]
  const acme = await workspace('acme', ada, bob, cy)
  await workspace('other', eve)
  return { ada, bob, cy, eve, acme }
}

const idOf = (res: { body: unknown }) => (res.body as { id: number }).id
const itemsOf = (res: { body: unknown }) => (res.body as { items: { id: number; title: string }[] }).items

describe('tasks routes', () => {
  test('401 without a cookie', async () => {
    for (const [method, path] of [
      ['GET', '/tasks'],
      ['POST', '/tasks'],
      ['GET', '/tasks/1'],
      ['PATCH', '/tasks/1'],
      ['POST', '/tasks/1/archive'],
      ['POST', '/tasks/1/unarchive'],
      ['GET', '/tasks/1/checklist'],
      ['POST', '/tasks/1/checklist'],
      ['PATCH', '/tasks/1/checklist/1'],
      ['DELETE', '/tasks/1/checklist/1'],
    ] as const) {
      const res = await call({ method, path, body: method === 'GET' ? undefined : {} })
      expect(res.status, `${method} ${path}`).toBe(401)
    }
  })

  test('C91: create with every field answers 201 with Location, and GET returns each value', async () => {
    const { ada, bob } = await setup()
    const body = {
      title: 'Hearing prep',
      taskType: 'meeting',
      assigneeUserId: bob.id,
      startAt: '2026-11-02T09:00:00.000Z',
      endAt: '2026-11-02T10:00:00.000Z',
      isAllDay: false,
      dueAt: '2026-11-05T12:00:00.000Z',
      recurrenceFrequency: 'weekly',
      recurrenceInterval: 2,
      recurrenceUntil: '2026-12-31T00:00:00.000Z',
      reminderOffsetsMinutes: [15, 60],
    }
    const created = await send('POST', '/tasks', ada, body)
    expect(created.status).toBe(201)
    expect(created.headers.get('location')).toBe(`/tasks/${idOf(created)}`)
    expect(created.body).not.toHaveProperty('organizationId')
    const read = await get(`/tasks/${idOf(created)}`, ada)
    expect(read.status).toBe(200)
    expect(read.body).toMatchObject({ ...body, createdByUserId: ada.id })
  })

  test('an invalid body is 422 in the problem format, and echoes nothing', async () => {
    const { ada } = await setup()
    const res = await send('POST', '/tasks', ada, { title: 'x', secret: 'leak-me' })
    expect(res.status).toBe(422)
    expect(res.headers.get('content-type')).toStartWith('application/problem+json')
    expect(JSON.stringify(res.body)).not.toContain('leak-me')
  })

  test('C92: PATCH assignee to an archived member answers 422, and the task keeps its assignee', async () => {
    const { ada, bob, cy, acme } = await setup()
    const id = idOf(await send('POST', '/tasks', ada, { title: 'Hand over', assigneeUserId: bob.id }))
    await db
      .update(members)
      .set({ archivedAt: new Date() })
      .where(sql`${members.organizationId} = ${acme} and ${members.userId} = ${cy.id}`)
    const res = await send('PATCH', `/tasks/${id}`, ada, { assigneeUserId: cy.id })
    expect(res.status).toBe(422)
    expect(res.body).toMatchObject({
      type: 'urn:tc96:problem:unknown-assignee',
      errors: [{ path: ['assigneeUserId'] }],
    })
    expect((await get(`/tasks/${id}`, ada)).body).toMatchObject({ assigneeUserId: bob.id })
    const created = await send('POST', '/tasks', ada, { title: 'x', assigneeUserId: cy.id })
    expect(created.status).toBe(422)
  })

  test('PATCH that makes the stored dates inconsistent answers 422 and leaves the task', async () => {
    const { ada } = await setup()
    const id = idOf(await send('POST', '/tasks', ada, { title: 'Planned', startAt: '2026-11-02T03:00:00.000Z' }))
    const res = await send('PATCH', `/tasks/${id}`, ada, { endAt: '2026-11-01T03:00:00.000Z' })
    expect(res.status).toBe(422)
    expect(res.headers.get('content-type')).toStartWith('application/problem+json')
    expect((await get(`/tasks/${id}`, ada)).body).toMatchObject({ endAt: null })
  })

  test('C93: a workspace task is read by another member; a restricted one is absent and 404', async () => {
    const { ada, bob } = await setup()
    const open = idOf(await send('POST', '/tasks', ada, { title: 'Open' }))
    const closed = idOf(await send('POST', '/tasks', ada, { title: 'Closed', visibility: 'restricted' }))
    expect((await get(`/tasks/${open}`, bob)).status).toBe(200)
    expect(itemsOf(await get('/tasks', bob)).map((item) => item.id)).toEqual([open])
    const hidden = await get(`/tasks/${closed}`, bob)
    expect(hidden.status).toBe(404)
    expect(hidden.body).toEqual((await get('/tasks/99999', bob)).body)
    expect(itemsOf(await get('/tasks', ada)).map((item) => item.id)).toEqual([closed, open])
    expect(((await get('/tasks', ada)).body as { total: number }).total).toBe(2)
  })

  test('C94: the assignee archiving or changing visibility gets 403 and the task is unchanged', async () => {
    const { ada, bob } = await setup()
    const id = idOf(await send('POST', '/tasks', ada, { title: 'Shared', assigneeUserId: bob.id }))
    const archived = await send('POST', `/tasks/${id}/archive`, bob)
    expect(archived.status).toBe(403)
    expect(archived.body).toMatchObject({ type: 'urn:tc96:problem:creator-only' })
    expect((await send('POST', `/tasks/${id}/unarchive`, bob)).status).toBe(403)
    const visibility = await send('PATCH', `/tasks/${id}`, bob, { visibility: 'restricted' })
    expect(visibility.status).toBe(403)
    expect(visibility.headers.get('content-type')).toStartWith('application/problem+json')
    expect((await get(`/tasks/${id}`, ada)).body).toMatchObject({ visibility: 'workspace', archivedAt: null })
  })

  test('C95: no route deletes a task; archive leaves the list, and archived=all brings it back', async () => {
    const { ada } = await setup()
    const id = idOf(await send('POST', '/tasks', ada, { title: 'Keep' }))
    expect([404, 405]).toContain((await send('DELETE', `/tasks/${id}`, ada)).status)
    expect((await get(`/tasks/${id}`, ada)).status).toBe(200)

    const archived = await send('POST', `/tasks/${id}/archive`, ada)
    expect(archived.status).toBe(200)
    expect((archived.body as { archivedAt: string | null }).archivedAt).not.toBeNull()
    expect(itemsOf(await get('/tasks', ada))).toEqual([])
    expect(itemsOf(await get('/tasks?archived=all', ada)).map((item) => item.id)).toEqual([id])
    expect((await get(`/tasks/${id}`, ada)).status).toBe(200)

    const restored = await send('POST', `/tasks/${id}/unarchive`, ada)
    expect(restored.body).toMatchObject({ archivedAt: null })
    expect(itemsOf(await get('/tasks', ada)).map((item) => item.id)).toEqual([id])
  })

  test('C186: a member who is neither creator nor assignee PATCHes a workspace task: 403, unchanged', async () => {
    const { ada, bob, cy } = await setup()
    const id = idOf(await send('POST', '/tasks', ada, { title: 'Mine', assigneeUserId: bob.id }))
    const res = await send('PATCH', `/tasks/${id}`, cy, { title: 'Hijacked' })
    expect(res.status).toBe(403)
    expect(res.headers.get('content-type')).toStartWith('application/problem+json')
    expect(res.body).toMatchObject({ type: 'urn:tc96:problem:forbidden' })
    expect((await get(`/tasks/${id}`, ada)).body).toMatchObject({ title: 'Mine' })
  })

  test('C187: defaults are other, pending, null; the assignee sets status and priority; an unknown type is 422', async () => {
    const { ada, bob } = await setup()
    const created = await send('POST', '/tasks', ada, { title: 'Defaults', assigneeUserId: bob.id })
    expect(created.status).toBe(201)
    expect(created.body).toMatchObject({ taskType: 'other', status: 'pending', priority: null })
    const patched = await send('PATCH', `/tasks/${idOf(created)}`, bob, { status: 'completed', priority: 'urgent' })
    expect(patched.status).toBe(200)
    expect(patched.body).toMatchObject({ status: 'completed', priority: 'urgent' })
    expect((patched.body as { completedAt: string | null }).completedAt).not.toBeNull()
    expect((await send('POST', '/tasks', ada, { title: 'x', taskType: 'hearing' })).status).toBe(422)
  })

  test('C97: another workspace answers 404 on every route, and its tasks never list', async () => {
    const { ada, eve } = await setup()
    const mine = idOf(await send('POST', '/tasks', ada, { title: 'Mine' }))
    const theirs = idOf(await send('POST', '/tasks', eve, { title: 'Theirs' }))
    const item = idOf(await send('POST', `/tasks/${theirs}/checklist`, eve, { title: 'Step' }))
    expect((await get(`/tasks/${theirs}`, ada)).status).toBe(404)
    expect((await send('PATCH', `/tasks/${theirs}`, ada, { title: 'x' })).status).toBe(404)
    expect((await send('POST', `/tasks/${theirs}/archive`, ada)).status).toBe(404)
    expect((await send('POST', `/tasks/${theirs}/unarchive`, ada)).status).toBe(404)
    expect((await get(`/tasks/${theirs}/checklist`, ada)).status).toBe(404)
    expect((await send('POST', `/tasks/${theirs}/checklist`, ada, { title: 'x' })).status).toBe(404)
    expect((await send('PATCH', `/tasks/${theirs}/checklist/${item}`, ada, { completed: true })).status).toBe(404)
    expect((await send('DELETE', `/tasks/${theirs}/checklist/${item}`, ada)).status).toBe(404)
    expect(itemsOf(await get('/tasks?archived=all', ada)).map((entry) => entry.id)).toEqual([mine])
  })
})

describe('checklist routes', () => {
  test('C96: the assignee adds two items in order, completes one, removes one; another member gets 403', async () => {
    const { ada, bob, cy } = await setup()
    const task = idOf(await send('POST', '/tasks', ada, { title: 'Checklist', assigneeUserId: bob.id }))
    const first = await send('POST', `/tasks/${task}/checklist`, bob, { title: 'First' })
    const second = await send('POST', `/tasks/${task}/checklist`, bob, { title: 'Second' })
    expect([first.status, second.status]).toEqual([201, 201])
    expect(first.body).not.toHaveProperty('organizationId')

    const list = await get(`/tasks/${task}/checklist`, ada)
    expect(list.status).toBe(200)
    expect((list.body as { title: string }[]).map((entry) => entry.title)).toEqual(['First', 'Second'])

    const done = await send('PATCH', `/tasks/${task}/checklist/${idOf(first)}`, bob, { completed: true })
    expect(done.status).toBe(200)
    expect((done.body as { completedAt: string | null }).completedAt).not.toBeNull()

    expect((await send('POST', `/tasks/${task}/checklist`, cy, { title: 'Nope' })).status).toBe(403)
    expect((await send('PATCH', `/tasks/${task}/checklist/${idOf(first)}`, cy, { completed: false })).status).toBe(403)
    expect((await send('DELETE', `/tasks/${task}/checklist/${idOf(first)}`, cy)).status).toBe(403)
    expect((await get(`/tasks/${task}/checklist`, cy)).status).toBe(200)

    const removed = await send('DELETE', `/tasks/${task}/checklist/${idOf(first)}`, bob)
    expect(removed.status).toBe(204)
    expect(removed.body).toBe('')
    expect((await send('DELETE', `/tasks/${task}/checklist/${idOf(first)}`, bob)).status).toBe(404)
    const rest = (await get(`/tasks/${task}/checklist`, ada)).body as { id: number }[]
    expect(rest.map((entry) => entry.id)).toEqual([idOf(second)])
  })

  test('a blank title is 422, and a full checklist answers 422 checklist-full', async () => {
    const { ada, acme } = await setup()
    const task = idOf(await send('POST', '/tasks', ada, { title: 'Full' }))
    expect((await send('POST', `/tasks/${task}/checklist`, ada, { title: '  ' })).status).toBe(422)
    await db.execute(
      sql`insert into task_checklist_items (organization_id, task_id, title, position)
          select ${acme}, ${task}, 'item ' || n, n from generate_series(0, 99) as n`,
    )
    const full = await send('POST', `/tasks/${task}/checklist`, ada, { title: 'One more' })
    expect(full.status).toBe(422)
    expect(full.body).toMatchObject({ type: 'urn:tc96:problem:checklist-full' })
  })

  test('a restricted task hides its checklist from a member who cannot read it', async () => {
    const { ada, bob } = await setup()
    const task = idOf(await send('POST', '/tasks', ada, { title: 'Closed', visibility: 'restricted' }))
    expect((await get(`/tasks/${task}/checklist`, bob)).status).toBe(404)
    expect((await send('POST', `/tasks/${task}/checklist`, bob, { title: 'x' })).status).toBe(404)
  })
})
