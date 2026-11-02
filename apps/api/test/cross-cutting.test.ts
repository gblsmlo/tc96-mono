import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'bun:test'
import { members, organizations, users } from '@tc96/database/schemas'
import { createTestDb } from '@tc96/database/testing'
import { RECORD_TYPES } from '@tc96/records/contract/query'
import { eq, sql } from 'drizzle-orm'
import { type Adapters, createAdapters, recordSubsets } from '../src/adapters'
import { createApiApp } from '../src/app'
import { type Caller, createCaller, signIn } from './caller'
import { createTestAuth, TEST_WEB_URL } from './test-auth'

// The adapter registry, the activity trail and the tags routes in-process on PGlite: real sessions, memberships
// written straight into the tables.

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
const workspace = async (slug: string, ...who: [Person, 'owner' | 'admin' | 'member'][]) => {
  const [row] = await db
    .insert(organizations)
    .values({ name: `Workspace ${slug}`, slug })
    .returning()
  if (!row) throw new Error('setup: organization')
  for (const [member, role] of who) await db.insert(members).values({ organizationId: row.id, userId: member.id, role })
  return row.id
}

const get = (path: string, who?: Person) => call({ method: 'GET', path, cookie: who?.cookie })
const send = (method: string, path: string, who: Person, body?: unknown) =>
  call({ method, path, cookie: who.cookie, body })

// Ada owns acme, Amy administers it, Bob is a member; Eve owns another workspace.
const setup = async () => {
  const [ada, amy, bob, eve] = [await person('ada'), await person('amy'), await person('bob'), await person('eve')] as [
    Person,
    Person,
    Person,
    Person,
  ]
  await workspace('acme', [ada, 'owner'], [amy, 'admin'], [bob, 'member'])
  await workspace('other', [eve, 'owner'])
  return { ada, amy, bob, eve }
}

const idOf = (res: { body: unknown }) => (res.body as { id: number }).id
const richBody = [{ type: 'p', children: [{ text: 'hello' }] }]
const task = async (who: Person, title = 'Call the client') => idOf(await send('POST', '/tasks', who, { title }))
const entry = async (who: Person, title = 'Kickoff') =>
  idOf(
    await send('POST', '/agenda', who, {
      title,
      startsAt: '2026-05-01T10:00:00Z',
      endsAt: '2026-05-01T11:00:00Z',
    }),
  )
const note = async (who: Person) => idOf(await send('POST', '/notes', who, { title: 'Plan', body: richBody }))
const tag = async (who: Person, name: string, color = 'blue') => idOf(await send('POST', '/tags', who, { name, color }))

describe('the adapter registry (I27)', () => {
  test('a registry without one record type does not typecheck', () => {
    // `bun run typecheck` fails on an unused `@ts-expect-error`, so this line fails it if the mapped type stops
    // requiring a key per record type.
    // @ts-expect-error `document` is missing
    const missing: Adapters = {
      task: createAdapters().task,
      agenda_entry: createAdapters().agenda_entry,
      note: createAdapters().note,
    }
    expect(Object.keys(missing)).toHaveLength(3)
  })

  test('has one adapter per record type and the subsets sit inside it', () => {
    const adapters = createAdapters()
    expect(Object.keys(adapters).sort()).toEqual([...RECORD_TYPES].sort())
    for (const subset of Object.values(recordSubsets))
      for (const type of subset) expect(RECORD_TYPES as readonly string[]).toContain(type)
    expect(recordSubsets.activitySubjects).toEqual(['task', 'agenda_entry', 'note'])
    expect(recordSubsets.taggable).toEqual(['task', 'agenda_entry'])
    expect(recordSubsets.linkable).toEqual(['task', 'agenda_entry'])
    expect(recordSubsets.viewCollections).toEqual(['task', 'agenda_entry', 'note'])
  })
})

describe('DELETE allowlist (I50)', () => {
  // Paths of later layers are listed ahead: L3g, L3h, L3i. `/tasks/:id/checklist/:itemId` stays until gap Q27.
  const allowed = [
    '/documents/:id',
    '/notes/:id',
    '/links/:id',
    '/saved-views/:id',
    '/tags/:id',
    '/tasks/:id/checklist/:itemId',
  ]
  const deletes = (routes: { method: string; path: string }[]) =>
    routes.filter((route) => route.method === 'DELETE').map((route) => route.path)

  test('every DELETE path of the api is on the allowlist', () => {
    const app = createApiApp(
      { db, auth: createTestAuth(db), storage: null, adapters: createAdapters() },
      { webOrigin: TEST_WEB_URL },
    )
    const found = deletes(app.routes)
    expect(found).toContain('/tags/:id')
    expect(found.filter((path) => !allowed.includes(path))).toEqual([])
  })

  test('a planted DELETE on a task or an agenda entry is caught', () => {
    const app = createApiApp(
      { db, auth: createTestAuth(db), storage: null, adapters: createAdapters() },
      { webOrigin: TEST_WEB_URL },
    )
      .delete('/tasks/:id', () => 'x')
      .delete('/agenda/:id', () => 'x')
    expect(deletes(app.routes).filter((path) => !allowed.includes(path))).toEqual(['/tasks/:id', '/agenda/:id'])
  })
})

describe('activity routes', () => {
  test('401 without a cookie, 403 without a workspace', async () => {
    expect((await get('/records/task/1/activity')).status).toBe(401)
    const lone = await person('lone')
    expect((await get('/records/task/1/activity', lone)).status).toBe(403)
  })

  test('a title change shows its event with actor, instant and the title from and to (C107)', async () => {
    const { ada } = await setup()
    const id = await task(ada)
    expect((await send('PATCH', `/tasks/${id}`, ada, { title: 'Call the lawyer' })).status).toBe(200)
    const res = await get(`/records/task/${id}/activity`, ada)
    expect(res.status).toBe(200)
    const events = res.body as { action: string; at: string; actor: { name: string } | null; changes: unknown[] }[]
    const updated = events.find((event) => event.action === 'updated')
    expect(updated?.actor?.name).toBe('Person ada')
    expect(Number.isNaN(Date.parse(updated?.at ?? ''))).toBe(false)
    expect(updated?.changes).toEqual([{ field: 'title', from: 'Call the client', to: 'Call the lawyer' }])
    expect(events.some((event) => event.action === 'created')).toBe(true)
  })

  test('the same for a note, and for an agenda entry', async () => {
    const { ada } = await setup()
    const id = await note(ada)
    expect((await send('PATCH', `/notes/${id}`, ada, { title: 'Plan B' })).status).toBe(200)
    const events = (await get(`/records/note/${id}/activity`, ada)).body as { action: string; changes: unknown[] }[]
    expect(events.find((event) => event.action === 'updated')?.changes).toEqual([
      { field: 'title', from: 'Plan', to: 'Plan B' },
    ])
    const entryId = await entry(ada)
    expect((await get(`/records/agenda_entry/${entryId}/activity`, ada)).status).toBe(200)
  })

  test("another workspace's record, an unknown id and an unreadable task are 404", async () => {
    const { ada, bob, eve } = await setup()
    const theirs = await task(eve)
    expect((await get(`/records/task/${theirs}/activity`, ada)).status).toBe(404)
    expect((await get('/records/task/99999/activity', ada)).status).toBe(404)
    const secret = await send('POST', '/tasks', ada, { title: 'Private', visibility: 'restricted' })
    expect(secret.status).toBe(201)
    expect((await get(`/records/task/${idOf(secret)}/activity`, bob)).status).toBe(404)
    expect((await get(`/records/task/${idOf(secret)}/activity`, ada)).status).toBe(200)
  })

  test('a link document puts its event with the name on the target; a document has no trail (C190)', async () => {
    const { ada } = await setup()
    const id = await task(ada)
    const doc = await send('POST', '/documents', ada, {
      kind: 'link',
      target: { type: 'task', id },
      name: 'Contract',
      url: 'https://example.com/contract',
    })
    expect(doc.status).toBe(201)
    const events = (await get(`/records/task/${id}/activity`, ada)).body as {
      action: string
      documentName: string | null
    }[]
    expect(events.find((event) => event.action === 'document_attached')?.documentName).toBe('Contract')
    expect((await get(`/records/document/${idOf(doc)}/activity`, ada)).status).toBe(422)
    expect((await get('/records/nonsense/1/activity', ada)).status).toBe(422)
  })
})

describe('tags routes', () => {
  test('401 without a cookie', async () => {
    for (const [method, path] of [
      ['GET', '/tags'],
      ['POST', '/tags'],
      ['PATCH', '/tags/1'],
      ['DELETE', '/tags/1'],
      ['PUT', '/records/task/1/tags'],
    ] as const) {
      const res = await call({ method, path, body: method === 'GET' ? undefined : {} })
      expect(res.status, `${method} ${path}`).toBe(401)
    }
  })

  test('a member cannot change the catalog; an admin adds; an owner renames; a member sees it (C108)', async () => {
    const { ada, amy, bob } = await setup()
    const denied = await send('POST', '/tags', bob, { name: 'Urgent', color: 'red' })
    expect(denied.status).toBe(403)
    expect(denied.headers.get('content-type')).toStartWith('application/problem+json')
    const created = await send('POST', '/tags', amy, { name: 'Urgent', color: 'red' })
    expect(created.status).toBe(201)
    const id = idOf(created)
    expect(created.headers.get('location')).toBe(`/tags/${id}`)
    expect((await send('PATCH', `/tags/${id}`, bob, { name: 'x' })).status).toBe(403)
    expect((await send('DELETE', `/tags/${id}`, bob)).status).toBe(403)
    expect((await send('PATCH', `/tags/${id}`, ada, { name: 'Critical' })).status).toBe(200)
    const list = await get('/tags', bob)
    expect(list.status).toBe(200)
    expect(list.body).toEqual([{ id, name: 'Critical', color: 'red' }])
  })

  test('a name that matches an existing one once normalized is a 409 duplicate (C109)', async () => {
    const { ada } = await setup()
    await tag(ada, 'Urgent', 'red')
    const dup = await send('POST', '/tags', ada, { name: ' urgent ', color: 'blue' })
    expect(dup.status).toBe(409)
    expect(dup.body).toMatchObject({ type: 'urn:tc96:problem:duplicate', status: 409 })
    expect(((await get('/tags', ada)).body as unknown[]).length).toBe(1)
    const other = await tag(ada, 'Baixa')
    expect((await send('PATCH', `/tags/${other}`, ada, { name: 'URGENT' })).status).toBe(409)
  })

  test('validation and unknown ids', async () => {
    const { ada, eve } = await setup()
    expect((await send('POST', '/tags', ada, { name: '', color: 'blue' })).status).toBe(422)
    expect((await send('POST', '/tags', ada, { name: 'x', color: 'neon' })).status).toBe(422)
    expect((await send('PATCH', '/tags/1', ada, {})).status).toBe(422)
    const theirs = await tag(eve, 'Theirs')
    expect((await send('PATCH', `/tags/${theirs}`, ada, { name: 'mine' })).status).toBe(404)
    expect((await send('DELETE', `/tags/${theirs}`, ada)).status).toBe(404)
  })

  test('a removed tag leaves the catalog and the records', async () => {
    const { ada } = await setup()
    const id = await tag(ada, 'Old')
    const taskId = await task(ada)
    await send('PUT', `/records/task/${taskId}/tags`, ada, { tagIds: [id] })
    const removed = await send('DELETE', `/tags/${id}`, ada)
    expect(removed.status).toBe(204)
    expect((await get('/tags', ada)).body).toEqual([])
    expect(((await get(`/tasks/${taskId}`, ada)).body as { tags: unknown[] }).tags).toEqual([])
  })

  test('tags on tasks and agenda entries filter their lists and travel inline (C110)', async () => {
    const { ada } = await setup()
    const one = await tag(ada, 'One')
    const two = await tag(ada, 'Two')
    const t1 = await task(ada, 'Tagged')
    const t2 = await task(ada, 'Plain')
    const e1 = await entry(ada, 'Tagged entry')
    await entry(ada, 'Plain entry')

    const put = await send('PUT', `/records/task/${t1}/tags`, ada, { tagIds: [one, two] })
    expect(put.status).toBe(200)
    expect((put.body as { name: string }[]).map((entryTag) => entryTag.name)).toEqual(['One', 'Two'])
    expect((await send('PUT', `/records/agenda_entry/${e1}/tags`, ada, { tagIds: [one] })).status).toBe(200)

    const tasks = (await get(`/tasks?tag=${one}`, ada)).body as { items: { id: number; tags: { id: number }[] }[] }
    expect(tasks.items.map((item) => item.id)).toEqual([t1])
    expect(tasks.items[0]?.tags.map((entryTag) => entryTag.id)).toEqual([one, two])
    const all = (await get('/tasks', ada)).body as { items: { id: number; tags: unknown[] }[] }
    expect(all.items.find((item) => item.id === t2)?.tags).toEqual([])

    const agenda = (await get(`/agenda?from=2026-01-01T00:00:00Z&to=2026-12-31T00:00:00Z&tag=${one}`, ada)).body as {
      items: { id: number; tags: unknown[] }[]
    }
    expect(agenda.items.map((item) => item.id)).toEqual([e1])
    expect(agenda.items[0]?.tags).toHaveLength(1)
    expect(((await get(`/agenda/${e1}`, ada)).body as { tags: unknown[] }).tags).toHaveLength(1)

    // Replacing the set, and clearing it.
    expect((await send('PUT', `/records/task/${t1}/tags`, ada, { tagIds: [two] })).body).toEqual([
      { id: two, name: 'Two', color: 'blue' },
    ])
    expect((await send('PUT', `/records/task/${t1}/tags`, ada, { tagIds: [] })).body).toEqual([])
  })

  test('tags on a note or a document are a 422 (C113)', async () => {
    const { ada } = await setup()
    const id = await tag(ada, 'One')
    const noteId = await note(ada)
    expect((await send('PUT', `/records/note/${noteId}/tags`, ada, { tagIds: [id] })).status).toBe(422)
    expect((await send('PUT', `/records/document/1/tags`, ada, { tagIds: [id] })).status).toBe(422)
  })

  test('a bad body, an unknown tag and 21 tags are 422; a foreign or unreadable record is 404', async () => {
    const { ada, bob, eve } = await setup()
    const id = await tag(ada, 'One')
    const taskId = await task(ada)
    expect((await send('PUT', `/records/task/${taskId}/tags`, ada, { tagIds: [id, id] })).status).toBe(422)
    expect((await send('PUT', `/records/task/${taskId}/tags`, ada, { tagIds: [99999] })).status).toBe(422)
    expect(
      (await send('PUT', `/records/task/${taskId}/tags`, ada, { tagIds: Array.from({ length: 21 }, (_, i) => i + 1) }))
        .status,
    ).toBe(422)
    expect((await send('PUT', `/records/task/${taskId}/tags`, ada, { tagIds: [id], extra: 1 })).status).toBe(422)

    const theirs = await task(eve)
    expect((await send('PUT', `/records/task/${theirs}/tags`, ada, { tagIds: [id] })).status).toBe(404)
    const secret = idOf(await send('POST', '/tasks', ada, { title: 'Private', visibility: 'restricted' }))
    expect((await send('PUT', `/records/task/${secret}/tags`, bob, { tagIds: [id] })).status).toBe(404)
  })

  test('the tags of a record the caller cannot read never leave the api', async () => {
    const { ada, bob } = await setup()
    const id = await tag(ada, 'Secret')
    const secret = idOf(await send('POST', '/tasks', ada, { title: 'Private', visibility: 'restricted' }))
    await send('PUT', `/records/task/${secret}/tags`, ada, { tagIds: [id] })
    const list = (await get('/tasks', bob)).body as { items: { id: number }[] }
    expect(list.items.map((item) => item.id)).not.toContain(secret)
    expect(JSON.stringify(list)).not.toContain('Secret')
    expect((await get(`/tasks/${secret}`, bob)).status).toBe(404)
  })
})
