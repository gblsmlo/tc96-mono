import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'bun:test'
import { listActivityOfDeleted } from '@tc96/activity'
import { members, organizations, users } from '@tc96/database/schemas'
import { createTestDb } from '@tc96/database/testing'
import { eq, sql } from 'drizzle-orm'
import { type Caller, createCaller, signIn } from './caller'
import { createTestAuth } from './test-auth'

// The agenda and notes routes in-process on PGlite: real sessions, memberships written straight into the tables.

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

const WINDOW = '?from=2026-01-01T00:00:00Z&to=2026-12-31T00:00:00Z'
const entryBody = { title: 'Kickoff', startsAt: '2026-05-01T10:00:00Z', endsAt: '2026-05-01T11:00:00Z' }
const richBody = [
  { type: 'h1', children: [{ text: 'Plan' }] },
  { type: 'p', children: [{ text: 'bold', bold: true }, { text: ' and plain' }] },
  { type: 'ul', children: [{ type: 'li', children: [{ text: 'one' }] }] },
]

// Two members of one workspace, and a stranger in another.
const setup = async () => {
  const [ada, bob, eve] = [await person('ada'), await person('bob'), await person('eve')] as [Person, Person, Person]
  await workspace('acme', ada, bob)
  await workspace('other', eve)
  return { ada, bob, eve }
}

const idOf = (res: { body: unknown }) => (res.body as { id: number }).id

describe('agenda routes', () => {
  test('401 without a cookie', async () => {
    for (const [method, path] of [
      ['GET', `/agenda${WINDOW}`],
      ['POST', '/agenda'],
      ['GET', '/agenda/1'],
      ['PATCH', '/agenda/1'],
      ['POST', '/agenda/1/cancel'],
    ] as const) {
      const res = await call({ method, path, body: method === 'GET' ? undefined : {} })
      expect(res.status, `${method} ${path}`).toBe(401)
    }
  })

  test('create answers 201 with Location, and an invalid body 422 (no echo)', async () => {
    const { ada } = await setup()
    const created = await send('POST', '/agenda', ada, entryBody)
    expect(created.status).toBe(201)
    expect(created.headers.get('location')).toBe(`/agenda/${idOf(created)}`)
    expect(created.body).toMatchObject({ title: 'Kickoff', organizerUserId: ada.id, cancelledAt: null })
    expect(created.body).not.toHaveProperty('organizationId')

    const bad = await send('POST', '/agenda', ada, { ...entryBody, endsAt: '2026-05-01T09:00:00Z', secret: 'leak-me' })
    expect(bad.status).toBe(422)
    expect(bad.headers.get('content-type')).toStartWith('application/problem+json')
    expect(JSON.stringify(bad.body)).not.toContain('leak-me')
  })

  test('PATCH ends before the stored start answers 422 invalid-interval, entry unchanged', async () => {
    const { ada } = await setup()
    const id = idOf(await send('POST', '/agenda', ada, entryBody))
    const res = await send('PATCH', `/agenda/${id}`, ada, { endsAt: '2026-05-01T09:00:00Z' })
    expect(res.status).toBe(422)
    expect(res.body).toMatchObject({ type: 'urn:tc96:problem:invalid-interval' })
    expect((await get(`/agenda/${id}`, ada)).body).toMatchObject({ endsAt: '2026-05-01T11:00:00.000Z' })
  })

  test('cancel keeps the entry readable, and a repeat keeps the first instant (C98)', async () => {
    const { ada } = await setup()
    const id = idOf(await send('POST', '/agenda', ada, entryBody))
    const first = await send('POST', `/agenda/${id}/cancel`, ada)
    expect(first.status).toBe(200)
    const { cancelledAt } = first.body as { cancelledAt: string | null }
    expect(cancelledAt).not.toBeNull()

    const read = await get(`/agenda/${id}`, ada)
    expect(read.status).toBe(200)
    expect((read.body as { cancelledAt: string }).cancelledAt).toBe(cancelledAt as string)

    const again = await send('POST', `/agenda/${id}/cancel`, ada)
    expect(again.status).toBe(200)
    expect((again.body as { cancelledAt: string }).cancelledAt).toBe(cancelledAt as string)
  })

  test('no route deletes an entry', async () => {
    const { ada } = await setup()
    const id = idOf(await send('POST', '/agenda', ada, entryBody))
    expect([404, 405]).toContain((await send('DELETE', `/agenda/${id}`, ada)).status)
    expect((await get(`/agenda/${id}`, ada)).status).toBe(200)
  })

  test("another workspace's entry is a 404 and absent from the list (C100)", async () => {
    const { ada, eve } = await setup()
    const mine = idOf(await send('POST', '/agenda', ada, entryBody))
    const theirs = idOf(await send('POST', '/agenda', eve, { ...entryBody, title: 'Secret' }))
    expect((await get(`/agenda/${theirs}`, ada)).status).toBe(404)
    expect((await send('PATCH', `/agenda/${theirs}`, ada, { title: 'x' })).status).toBe(404)
    expect((await send('POST', `/agenda/${theirs}/cancel`, ada)).status).toBe(404)
    expect((await get('/agenda/99999', ada)).status).toBe(404)
    const list = (await get(`/agenda${WINDOW}`, ada)).body as { items: { id: number }[] }
    expect(list.items.map((item) => item.id)).toEqual([mine])
  })

  test('another active member reads, but cannot change or cancel (C188)', async () => {
    const { ada, bob } = await setup()
    const id = idOf(await send('POST', '/agenda', ada, entryBody))
    expect((await get(`/agenda/${id}`, bob)).status).toBe(200)
    const list = (await get(`/agenda${WINDOW}`, bob)).body as { items: { id: number }[] }
    expect(list.items.map((item) => item.id)).toEqual([id])

    for (const res of [
      await send('PATCH', `/agenda/${id}`, bob, { title: 'Hijack' }),
      await send('POST', `/agenda/${id}/cancel`, bob),
    ]) {
      expect(res.status).toBe(403)
      expect(res.headers.get('content-type')).toStartWith('application/problem+json')
    }
    expect((await get(`/agenda/${id}`, ada)).body).toMatchObject({ title: 'Kickoff', cancelledAt: null })
  })

  test('a window that ends before it starts is 422', async () => {
    const { ada } = await setup()
    expect((await get('/agenda?from=2026-06-01T00:00:00Z&to=2026-05-01T00:00:00Z', ada)).status).toBe(422)
  })
})

describe('notes routes', () => {
  test('401 without a cookie', async () => {
    for (const [method, path] of [
      ['GET', '/notes'],
      ['POST', '/notes'],
      ['GET', '/notes/1'],
      ['PATCH', '/notes/1'],
    ] as const) {
      const res = await call({ method, path, body: method === 'GET' ? undefined : {} })
      expect(res.status, `${method} ${path}`).toBe(401)
    }
  })

  test('rich text reads back unchanged, after create and after update (C99)', async () => {
    const { ada } = await setup()
    const created = await send('POST', '/notes', ada, { title: 'Plan', body: richBody })
    expect(created.status).toBe(201)
    expect(created.headers.get('location')).toBe(`/notes/${idOf(created)}`)
    const id = idOf(created)
    expect(((await get(`/notes/${id}`, ada)).body as { body: unknown }).body).toEqual(richBody)

    const next = [{ type: 'p', children: [{ text: 'rewritten', italic: true }] }]
    expect((await send('PATCH', `/notes/${id}`, ada, { body: next })).status).toBe(200)
    const read = (await get(`/notes/${id}`, ada)).body as { title: string; body: unknown }
    expect(read.body).toEqual(next)
    expect(read.title).toBe('Plan')
  })

  test('an invalid body is 422', async () => {
    const { ada } = await setup()
    expect((await send('POST', '/notes', ada, { title: 'x', body: 'not rich text' })).status).toBe(422)
    expect((await send('POST', '/notes', ada, { title: '', body: richBody })).status).toBe(422)
  })

  test("another workspace's note is a 404 and absent from the list (C100)", async () => {
    const { ada, eve } = await setup()
    const mine = idOf(await send('POST', '/notes', ada, { title: 'Mine', body: richBody }))
    const theirs = idOf(await send('POST', '/notes', eve, { title: 'Theirs', body: richBody }))
    expect((await get(`/notes/${theirs}`, ada)).status).toBe(404)
    expect((await send('PATCH', `/notes/${theirs}`, ada, { title: 'x' })).status).toBe(404)
    const list = (await get('/notes', ada)).body as { items: { id: number }[] }
    expect(list.items.map((item) => item.id)).toEqual([mine])
  })

  test('another active member reads, but cannot change (C188)', async () => {
    const { ada, bob } = await setup()
    const id = idOf(await send('POST', '/notes', ada, { title: 'Mine', body: richBody }))
    expect((await get(`/notes/${id}`, bob)).status).toBe(200)
    const list = (await get('/notes', bob)).body as { items: { id: number }[] }
    expect(list.items.map((item) => item.id)).toEqual([id])

    const res = await send('PATCH', `/notes/${id}`, bob, { title: 'Hijack' })
    expect(res.status).toBe(403)
    expect(res.headers.get('content-type')).toStartWith('application/problem+json')
    expect((await get(`/notes/${id}`, ada)).body).toMatchObject({ title: 'Mine' })
  })
})

describe('note deletion', () => {
  const trailOf = async (slug: string, noteId: number) => {
    const [org] = await db.select({ id: organizations.id }).from(organizations).where(eq(organizations.slug, slug))
    if (!org) throw new Error('setup: organization')
    return listActivityOfDeleted(db, { organizationId: org.id, userId: 0 }, { type: 'note', id: noteId })
  }
  const note = (who: Person, title = 'Plan') => send('POST', '/notes', who, { title, body: richBody }).then(idOf)

  test('401 without a cookie', async () => {
    expect((await call({ method: 'DELETE', path: '/notes/1' })).status).toBe(401)
  })

  test('the author deletes: 204, gone from the list, 404 at its address, trail kept and ended by deleted (C196, C197)', async () => {
    const { ada, bob } = await setup()
    const id = await note(ada)
    await send('PATCH', `/notes/${id}`, ada, { title: 'Renamed' })
    const kept = await note(ada, 'Kept')

    expect((await send('DELETE', `/notes/${id}`, ada)).status).toBe(204)
    expect((await get(`/notes/${id}`, bob)).status).toBe(404)
    const list = (await get('/notes', ada)).body as { items: { id: number }[] }
    expect(list.items.map((item) => item.id)).toEqual([kept])
    expect((await send('DELETE', `/notes/${id}`, ada)).status).toBe(404)

    const trail = await trailOf('acme', id)
    expect(trail.map((event) => event.action)).toEqual(['deleted', 'updated', 'created'])
    expect(trail[0]?.actor).toEqual({ id: ada.id, name: 'Person ada' })
    expect(trail[0]?.at).toBeInstanceOf(Date)
    expect((await get(`/records/note/${id}/activity`, ada)).status).toBe(404)
  })

  test('another active member gets 403, the note remains and no deleted event is written (C198)', async () => {
    const { ada, bob } = await setup()
    const id = await note(ada)
    const res = await send('DELETE', `/notes/${id}`, bob)
    expect(res.status).toBe(403)
    expect(res.headers.get('content-type')).toStartWith('application/problem+json')
    expect((await get(`/notes/${id}`, bob)).status).toBe(200)
    const list = (await get('/notes', bob)).body as { items: { id: number }[] }
    expect(list.items.map((item) => item.id)).toEqual([id])
    expect((await trailOf('acme', id)).map((event) => event.action)).toEqual(['created'])
  })

  test("another workspace's note is 404 and stays untouched (C199)", async () => {
    const { ada, eve } = await setup()
    const theirs = await note(eve, 'Theirs')
    expect((await send('DELETE', `/notes/${theirs}`, ada)).status).toBe(404)
    expect((await get(`/notes/${theirs}`, eve)).status).toBe(200)
    expect((await trailOf('other', theirs)).map((event) => event.action)).toEqual(['created'])
  })
})
