import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'bun:test'
import { members, organizations, users } from '@tc96/database/schemas'
import { createTestDb } from '@tc96/database/testing'
import { eq, sql } from 'drizzle-orm'
import { type Caller, createCaller, signIn } from './caller'
import { createTestAuth } from './test-auth'

// The record links and saved views routes in-process on PGlite: real sessions, memberships written straight into the
// tables.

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

// Ada owns acme, Bob is a member of it; Eve owns another workspace.
const setup = async () => {
  const [ada, bob, eve] = [await person('ada'), await person('bob'), await person('eve')] as [Person, Person, Person]
  await workspace('acme', [ada, 'owner'], [bob, 'member'])
  await workspace('other', [eve, 'owner'])
  return { ada, bob, eve }
}

const idOf = (res: { body: unknown }) => (res.body as { id: number }).id
const task = async (who: Person, title = 'Call the client', extra: object = {}) =>
  idOf(await send('POST', '/tasks', who, { title, ...extra }))
const entry = async (who: Person, title = 'Kickoff') =>
  idOf(
    await send('POST', '/agenda', who, {
      title,
      startsAt: '2026-05-01T10:00:00Z',
      endsAt: '2026-05-01T11:00:00Z',
    }),
  )
const note = async (who: Person) =>
  idOf(await send('POST', '/notes', who, { title: 'Plan', body: [{ type: 'p', children: [{ text: 'hi' }] }] }))

type Link = { id: number; other: { type: string; id: number; title: string } }
const links = async (type: string, id: number, who: Person) =>
  (await get(`/records/${type}/${id}/links`, who)).body as Link[]
const link = (who: Person, from: unknown, to: unknown) => send('POST', '/links', who, { from, to })

describe('record links routes', () => {
  test('401 without a cookie, 403 without a workspace', async () => {
    expect((await get('/records/task/1/links')).status).toBe(401)
    const lone = await person('lone')
    expect((await get('/records/task/1/links', lone)).status).toBe(403)
    expect((await link(lone, { type: 'task', id: 1 }, { type: 'task', id: 2 })).status).toBe(403)
    expect((await send('DELETE', '/links/1', lone)).status).toBe(403)
  })

  test('links a task to an agenda entry; each end lists the other with its title (C111)', async () => {
    const { ada } = await setup()
    const t = await task(ada, 'Send the contract')
    const e = await entry(ada, 'Kickoff')
    const res = await link(ada, { type: 'task', id: t }, { type: 'agenda_entry', id: e })
    expect(res.status).toBe(201)
    expect(res.headers.get('location')).toBe(`/records/task/${t}/links`)
    expect(res.body).toMatchObject({ other: { type: 'agenda_entry', id: e, title: 'Kickoff' } })
    expect((await links('task', t, ada)).map((l) => l.other)).toEqual([
      { type: 'agenda_entry', id: e, title: 'Kickoff' },
    ])
    expect((await links('agenda_entry', e, ada)).map((l) => l.other)).toEqual([
      { type: 'task', id: t, title: 'Send the contract' },
    ])
  })

  test('the same pair again, in either order, is 409 duplicate with one row (C111)', async () => {
    const { ada } = await setup()
    const t = await task(ada)
    const e = await entry(ada)
    const a = { type: 'task', id: t }
    const b = { type: 'agenda_entry', id: e }
    expect((await link(ada, a, b)).status).toBe(201)
    const again = await link(ada, a, b)
    expect(again.status).toBe(409)
    expect(again.headers.get('content-type')).toContain('application/problem+json')
    expect((await link(ada, b, a)).status).toBe(409)
    expect(await links('task', t, ada)).toHaveLength(1)
  })

  test('an end of another workspace, an unknown end and an unreadable end are 404 (C111, AC-13)', async () => {
    const { ada, bob, eve } = await setup()
    const mine = await task(ada)
    const theirs = await task(eve)
    expect((await link(ada, { type: 'task', id: mine }, { type: 'task', id: theirs })).status).toBe(404)
    expect((await link(ada, { type: 'task', id: mine }, { type: 'task', id: 99999 })).status).toBe(404)
    expect((await get(`/records/task/${theirs}/links`, ada)).status).toBe(404)
    const secret = await task(ada, 'Private', { visibility: 'restricted' })
    expect((await link(bob, { type: 'task', id: mine }, { type: 'task', id: secret })).status).toBe(404)
    expect((await get(`/records/task/${secret}/links`, bob)).status).toBe(404)
  })

  test('a note end, a self-link and a malformed body are 422 (C202)', async () => {
    const { ada } = await setup()
    const t = await task(ada)
    const n = await note(ada)
    expect((await link(ada, { type: 'task', id: t }, { type: 'note', id: n })).status).toBe(422)
    expect((await link(ada, { type: 'note', id: n }, { type: 'task', id: t })).status).toBe(422)
    expect((await link(ada, { type: 'task', id: t }, { type: 'task', id: t })).status).toBe(422)
    expect((await send('POST', '/links', ada, { from: { type: 'task', id: t } })).status).toBe(422)
    expect((await get(`/records/nonsense/1/links`, ada)).status).toBe(422)
  })

  test('a link to a record the viewer cannot read is left out of their list (C181)', async () => {
    const { ada, bob } = await setup()
    const open = await task(ada, 'Open')
    const secret = await task(ada, 'Private', { visibility: 'restricted' })
    expect((await link(ada, { type: 'task', id: open }, { type: 'task', id: secret })).status).toBe(201)
    expect((await links('task', open, ada)).map((l) => l.other.title)).toEqual(['Private'])
    expect(await links('task', open, bob)).toEqual([])
  })

  test('removing a link needs both ends: 204 and neither end lists it; otherwise 404 and it remains (C200)', async () => {
    const { ada, bob } = await setup()
    const open = await task(ada, 'Open')
    const secret = await task(ada, 'Private', { visibility: 'restricted' })
    const e = await entry(ada)
    const hidden = idOf(await link(ada, { type: 'task', id: open }, { type: 'task', id: secret }))
    const shown = idOf(await link(ada, { type: 'task', id: open }, { type: 'agenda_entry', id: e }))
    expect((await send('DELETE', `/links/${hidden}`, bob)).status).toBe(404)
    expect(await links('task', open, ada)).toHaveLength(2)
    expect((await send('DELETE', `/links/${shown}`, bob)).status).toBe(204)
    expect((await send('DELETE', `/links/${shown}`, bob)).status).toBe(404)
    expect((await links('task', open, ada)).map((l) => l.id)).toEqual([hidden])
    expect(await links('agenda_entry', e, ada)).toEqual([])
  })

  test("another workspace's link is 404 on delete", async () => {
    const { ada, eve } = await setup()
    const a = await task(ada)
    const b = await task(ada, 'Other')
    const id = idOf(await link(ada, { type: 'task', id: a }, { type: 'task', id: b }))
    expect((await send('DELETE', `/links/${id}`, eve)).status).toBe(404)
    expect(await links('task', a, ada)).toHaveLength(1)
  })
})

describe('saved views routes', () => {
  const config = { filters: { status: 'in_progress' }, sort: null, layout: 'list' }
  const save = (who: Person, body: unknown) => send('POST', '/saved-views', who, body)
  const view = (name = 'Mine', collection = 'task') => ({ name, collection, configuration: config })
  const listed = async (collection: string, who: Person) =>
    (await get(`/saved-views?collection=${collection}`, who)).body as {
      id: number
      name: string
      collection: string
      configuration: unknown
    }[]

  test('401 without a cookie, 403 without a workspace', async () => {
    expect((await get('/saved-views?collection=task')).status).toBe(401)
    const lone = await person('lone')
    expect((await get('/saved-views?collection=task', lone)).status).toBe(403)
    expect((await save(lone, view())).status).toBe(403)
  })

  test('saves a view for task; its owner lists it under task only, with the same configuration (C112)', async () => {
    const { ada, bob } = await setup()
    const res = await save(ada, view('Open tasks'))
    expect(res.status).toBe(201)
    expect(res.headers.get('location')).toBe(`/saved-views/${idOf(res)}`)
    expect(res.body).toEqual({ id: idOf(res), name: 'Open tasks', collection: 'task', configuration: config })
    expect(await listed('task', ada)).toEqual([
      { id: idOf(res), name: 'Open tasks', collection: 'task', configuration: config },
    ])
    expect(await listed('agenda_entry', ada)).toEqual([])
    expect(await listed('task', bob)).toEqual([])
  })

  test('the same name again is 409 duplicate, a bad body or collection is 422 (C112)', async () => {
    const { ada } = await setup()
    expect((await save(ada, view())).status).toBe(201)
    const again = await save(ada, view())
    expect(again.status).toBe(409)
    expect(again.headers.get('content-type')).toContain('application/problem+json')
    expect((await save(ada, view('Other', 'document'))).status).toBe(422)
    expect((await save(ada, { ...view(), organizationId: 2 })).status).toBe(422)
    expect((await save(ada, { ...view(), configuration: { ...config, filters: { owner: 1 } } })).status).toBe(422)
    expect((await get('/saved-views?collection=document', ada)).status).toBe(422)
    expect((await get('/saved-views', ada)).status).toBe(422)
  })

  test("a tag id outside the caller's workspace is refused, one of its catalog is kept", async () => {
    const { ada, eve } = await setup()
    const mine = idOf(await send('POST', '/tags', ada, { name: 'Urgent', color: 'red' }))
    const theirs = idOf(await send('POST', '/tags', eve, { name: 'Theirs', color: 'blue' }))
    const withTags = (ids: number[]) => ({
      ...view(`Tags ${ids.join()}`),
      configuration: { ...config, filters: { tagIds: ids } },
    })
    expect((await save(ada, withTags([mine]))).status).toBe(201)
    expect((await save(ada, withTags([theirs]))).status).toBe(422)
    expect((await save(ada, withTags([mine, 99999]))).status).toBe(422)
  })

  test('a sort field outside the collection is 422; its own is kept', async () => {
    const { ada } = await setup()
    const sorted = (collection: string, field: string) => ({
      ...view(`Sort ${collection} ${field}`, collection),
      configuration: { ...config, sort: { field, direction: 'asc' } },
    })
    for (const field of ['organization_id', 'title; drop table tasks', '__proto__', 'startsAt']) {
      expect((await save(ada, sorted('task', field))).status).toBe(422)
    }
    expect((await save(ada, sorted('task', 'title'))).status).toBe(201)
    expect((await save(ada, sorted('note', 'updatedAt'))).status).toBe(201)
  })

  test('a tag deleted after the save is dropped from the stored tagIds on read', async () => {
    const { ada } = await setup()
    const kept = idOf(await send('POST', '/tags', ada, { name: 'Kept', color: 'red' }))
    const gone = idOf(await send('POST', '/tags', ada, { name: 'Gone', color: 'blue' }))
    const both = idOf(
      await save(ada, { ...view('Both'), configuration: { ...config, filters: { tagIds: [kept, gone] } } }),
    )
    const only = idOf(await save(ada, { ...view('Only'), configuration: { ...config, filters: { tagIds: [gone] } } }))
    expect((await send('DELETE', `/tags/${gone}`, ada)).status).toBe(204)
    const byName = Object.fromEntries((await listed('task', ada)).map((v) => [v.name, v.configuration]))
    expect(byName.Both).toEqual({ ...config, filters: { tagIds: [kept] } })
    expect(byName.Only).toEqual({ ...config, filters: {} })
    const renamed = await send('PATCH', `/saved-views/${both}`, ada, { name: 'Both 2' })
    expect(renamed.body).toMatchObject({ configuration: { filters: { tagIds: [kept] } } })
    expect(only).toBeGreaterThan(0)
  })

  test('the owner renames (200, listed with the new name) and deletes (204, no longer listed) (C201)', async () => {
    const { ada } = await setup()
    const id = idOf(await save(ada, view('Old')))
    await save(ada, view('Taken'))
    const renamed = await send('PATCH', `/saved-views/${id}`, ada, { name: 'New' })
    expect(renamed.status).toBe(200)
    expect(renamed.body).toMatchObject({ id, name: 'New', configuration: config })
    expect((await listed('task', ada)).map((v) => v.name).sort()).toEqual(['New', 'Taken'])
    expect((await send('PATCH', `/saved-views/${id}`, ada, { name: 'Taken' })).status).toBe(409)
    expect((await send('PATCH', `/saved-views/${id}`, ada, { name: ' ' })).status).toBe(422)
    expect((await send('DELETE', `/saved-views/${id}`, ada)).status).toBe(204)
    expect((await listed('task', ada)).map((v) => v.name)).toEqual(['Taken'])
    expect((await send('DELETE', `/saved-views/${id}`, ada)).status).toBe(404)
  })

  test("another member's PATCH or DELETE is 404 and leaves the view unchanged (C201)", async () => {
    const { ada, bob, eve } = await setup()
    const id = idOf(await save(ada, view('Mine')))
    for (const other of [bob, eve]) {
      expect((await send('PATCH', `/saved-views/${id}`, other, { name: 'Stolen' })).status).toBe(404)
      expect((await send('DELETE', `/saved-views/${id}`, other)).status).toBe(404)
    }
    expect((await listed('task', ada)).map((v) => v.name)).toEqual(['Mine'])
  })
})
