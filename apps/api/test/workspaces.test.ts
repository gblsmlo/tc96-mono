import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'bun:test'
import { members, organizations, users } from '@tc96/database/schemas'
import { createTestDb } from '@tc96/database/testing'
import { and, eq, sql } from 'drizzle-orm'
import { type Caller, createCaller, signIn } from './caller'
import { createTestAuth } from './test-auth'

// The workspace routes in-process on PGlite: real sessions from Better Auth, memberships written straight
// into the tables (the api has no route that adds a member), every request through the whole app.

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
const workspace = async (slug: string) => {
  const [row] = await db
    .insert(organizations)
    .values({ name: `Workspace ${slug}`, slug })
    .returning()
  if (!row) throw new Error('setup: organization')
  return row.id
}
const join = async (organizationId: number, userId: number, role: 'owner' | 'admin' | 'member', archived = false) => {
  await db.insert(members).values({ organizationId, userId, role, archivedAt: archived ? new Date() : null })
}
const memberIdOf = async (organizationId: number, userId: number) => {
  const [row] = await db
    .select({ id: members.id })
    .from(members)
    .where(and(eq(members.organizationId, organizationId), eq(members.userId, userId)))
  if (!row) throw new Error('setup: member')
  return row.id
}
const rowOf = async (id: number) => {
  const [row] = await db.select().from(members).where(eq(members.id, id))
  if (!row) throw new Error('setup: row')
  return row
}
const nameOf = async (organizationId: number) => {
  const [row] = await db.select().from(organizations).where(eq(organizations.id, organizationId))
  return row?.name
}

const get = (path: string, who?: Person) => call({ method: 'GET', path, cookie: who?.cookie })
const send = (method: string, path: string, who: Person, body?: unknown) =>
  call({ method, path, cookie: who.cookie, body })

// One workspace with an owner, an admin and a member, as most checks need.
const team = async () => {
  const [owner, admin, member] = [await person('owner'), await person('admin'), await person('member')] as [
    Person,
    Person,
    Person,
  ]
  const org = await workspace('acme')
  await join(org, owner.id, 'owner')
  await join(org, admin.id, 'admin')
  await join(org, member.id, 'member')
  return { org, owner, admin, member }
}

describe('the workspace macro (I24)', () => {
  test('answers 401 without a cookie, on every guarded route', async () => {
    for (const [method, path] of [
      ['GET', '/members'],
      ['PATCH', '/workspaces/current'],
      ['GET', '/users'],
      ['GET', '/users/1'],
    ] as const) {
      const res = await call({ method, path, body: method === 'PATCH' ? { name: 'Nope' } : undefined })
      expect(res.status, `${method} ${path}`).toBe(401)
      expect(res.headers.get('content-type')).toStartWith('application/problem+json')
    }
  })

  test('answers a 403 problem for first_access, archived and unresolved, and 200 for ready', async () => {
    const lonely = await person('lonely')
    const gone = await person('gone')
    const torn = await person('torn')
    const ready = await person('ready')
    const [one, two] = [await workspace('one'), await workspace('two')]
    await join(one, gone.id, 'member', true)
    await join(one, torn.id, 'member')
    await join(two, torn.id, 'member')
    await join(one, ready.id, 'owner')

    for (const who of [lonely, gone, torn]) {
      const res = await get('/members', who)
      expect(res.status).toBe(403)
      expect(res.headers.get('content-type')).toStartWith('application/problem+json')
      expect(res.body).toMatchObject({ status: 403, title: 'Forbidden' })
    }
    expect((await get('/members', ready)).status).toBe(200)
  })
})

describe('GET /workspaces/current', () => {
  test('401 without a session, first_access for a user with no membership (C78)', async () => {
    expect((await get('/workspaces/current')).status).toBe(401)
    expect((await get('/workspaces/current', await person('ada'))).body).toEqual({ status: 'first_access' })
  })

  test('archived, and unresolved with two active memberships none on the session (C82)', async () => {
    const gone = await person('gone')
    const torn = await person('torn')
    const [one, two] = [await workspace('one'), await workspace('two')]
    await join(one, gone.id, 'member', true)
    await join(one, torn.id, 'member')
    await join(two, torn.id, 'member')
    expect((await get('/workspaces/current', gone)).body).toEqual({ status: 'archived' })
    expect((await get('/workspaces/current', torn)).body).toEqual({ status: 'unresolved' })
    expect((await get('/members', gone)).status).toBe(403)
    expect((await get('/members', torn)).status).toBe(403)
  })
})

describe('POST /workspaces', () => {
  test('creates the workspace with 201, and the creator is its owner (C79)', async () => {
    const ada = await person('ada')
    const res = await send('POST', '/workspaces', ada, { name: 'Acme Legal', slug: 'acme-legal' })
    expect(res.status).toBe(201)
    expect(res.headers.get('location')).toBe('/workspaces/current')
    expect(res.body).toMatchObject({ name: 'Acme Legal', slug: 'acme-legal' })
    expect((await get('/workspaces/current', ada)).body).toMatchObject({
      status: 'ready',
      role: 'owner',
      workspace: { slug: 'acme-legal' },
    })
  })

  test('a taken slug is a 409 with path ["slug"], a reserved one a 422 with path ["slug"], nothing created (C80)', async () => {
    const [ada, grace] = [await person('ada'), await person('grace')]
    await send('POST', '/workspaces', ada, { name: 'Acme', slug: 'acme' })
    const taken = await send('POST', '/workspaces', grace, { name: 'Other', slug: 'acme' })
    expect(taken.status).toBe(409)
    expect(taken.body).toMatchObject({ type: 'urn:tc96:problem:slug-taken', errors: [{ path: ['slug'] }] })
    const reserved = await send('POST', '/workspaces', grace, { name: 'Other', slug: 'admin' })
    expect(reserved.status).toBe(422)
    expect(reserved.body).toMatchObject({ errors: [{ path: ['slug'] }] })
    expect(await db.$count(organizations)).toBe(1)
    expect(await db.$count(members, eq(members.userId, grace.id))).toBe(0)
  })

  test('a second create by a user with a workspace is a 409, and still one membership (C81)', async () => {
    const ada = await person('ada')
    await send('POST', '/workspaces', ada, { name: 'Acme', slug: 'acme' })
    const second = await send('POST', '/workspaces', ada, { name: 'Again', slug: 'again' })
    expect(second.status).toBe(409)
    expect(second.body).toMatchObject({ type: 'urn:tc96:problem:already-has-workspace' })
    expect(await db.$count(members, eq(members.userId, ada.id))).toBe(1)
  })

  test('401 without a session', async () => {
    expect((await call({ method: 'POST', path: '/workspaces', body: { name: 'Acme', slug: 'acme' } })).status).toBe(401)
  })
})

describe('PATCH /workspaces/current', () => {
  test('owner and admin rename it, the slug stays, and a body with a slug is a 422 (C83)', async () => {
    const { org, owner, admin } = await team()
    expect((await send('PATCH', '/workspaces/current', owner, { name: 'Renamed By Owner' })).body).toMatchObject({
      name: 'Renamed By Owner',
      slug: 'acme',
    })
    expect((await send('PATCH', '/workspaces/current', admin, { name: 'Renamed By Admin' })).status).toBe(200)
    const withSlug = await send('PATCH', '/workspaces/current', owner, { name: 'Other Name', slug: 'other' })
    expect(withSlug.status).toBe(422)
    expect(await nameOf(org)).toBe('Renamed By Admin')
  })

  test('a member gets a 403 problem and the name is unchanged (C84)', async () => {
    const { org, member } = await team()
    const res = await send('PATCH', '/workspaces/current', member, { name: 'Hijacked' })
    expect(res.status).toBe(403)
    expect(res.body).toMatchObject({ type: 'urn:tc96:problem:forbidden', status: 403 })
    expect(await nameOf(org)).toBe('Workspace acme')
  })

  test('takes no slug or id from the request: it is the session workspace only', async () => {
    const { owner } = await team()
    const other = await workspace('other')
    const res = await send('PATCH', `/workspaces/current?organizationId=${other}&slug=other`, owner, {
      name: 'Mine Only',
    })
    expect(res.status).toBe(200)
    expect(await nameOf(other)).toBe('Workspace other')
  })
})

describe('members', () => {
  test('GET /members lists the workspace members, archived included', async () => {
    const { org, owner } = await team()
    const old = await person('old')
    await join(org, old.id, 'member', true)
    const res = await get('/members', owner)
    expect(res.status).toBe(200)
    expect((res.body as { role: string }[]).map((member) => member.role)).toEqual([
      'owner',
      'admin',
      'member',
      'member',
    ])
  })

  test('an archive applies on the next request, and an unarchive restores access (C85, C86)', async () => {
    const { org, owner, member } = await team()
    expect((await get('/members', member)).status).toBe(200)
    const id = await memberIdOf(org, member.id)
    expect((await send('POST', `/members/${id}/archive`, owner)).status).toBe(200)
    expect((await get('/members', member)).status).toBe(403)
    const back = await send('POST', `/members/${id}/unarchive`, owner)
    expect(back.status).toBe(200)
    expect(back.body).toMatchObject({ archivedAt: null })
    expect((await get('/members', member)).status).toBe(200)
  })

  test('there is no way to delete a member (C87)', async () => {
    const { org, owner, member } = await team()
    const id = await memberIdOf(org, member.id)
    expect([404, 405]).toContain((await send('DELETE', `/members/${id}`, owner)).status)
    expect(await rowOf(id)).toBeDefined()
  })

  test('the last active owner is never lowered nor archived; with two, one lowers the other (C88)', async () => {
    const { org, owner, admin } = await team()
    const old = await person('old')
    await join(org, old.id, 'owner', true)
    const ownerRow = await memberIdOf(org, owner.id)
    for (const res of [
      await send('PATCH', `/members/${ownerRow}/role`, owner, { role: 'admin' }),
      await send('POST', `/members/${ownerRow}/archive`, owner),
    ]) {
      expect(res.status).toBe(409)
      expect(res.body).toMatchObject({ type: 'urn:tc96:problem:last-owner' })
    }
    expect((await rowOf(ownerRow)).role).toBe('owner')

    await db.update(members).set({ role: 'owner', archivedAt: null }).where(eq(members.userId, admin.id))
    expect(
      (await send('PATCH', `/members/${await memberIdOf(org, admin.id)}/role`, owner, { role: 'admin' })).status,
    ).toBe(200)
  })

  test('a role an admin was given is seen on that member next request (C89)', async () => {
    const { org, owner, member } = await team()
    expect((await send('PATCH', '/workspaces/current', member, { name: 'Member Try' })).status).toBe(403)
    const id = await memberIdOf(org, member.id)
    const res = await send('PATCH', `/members/${id}/role`, owner, { role: 'admin' })
    expect(res.body).toMatchObject({ role: 'admin' })
    expect((await get('/workspaces/current', member)).body).toMatchObject({ status: 'ready', role: 'admin' })
    expect((await send('PATCH', '/workspaces/current', member, { name: 'Member Try' })).status).toBe(200)
  })

  test("another workspace's member id answers the same 404 as an unknown id (C90)", async () => {
    const { owner } = await team()
    const other = await workspace('other')
    const stranger = await person('stranger')
    await join(other, stranger.id, 'member')
    const foreign = await memberIdOf(other, stranger.id)
    for (const [method, suffix, body] of [
      ['PATCH', 'role', { role: 'admin' }],
      ['POST', 'archive', undefined],
      ['POST', 'unarchive', undefined],
    ] as const) {
      const theirs = await send(method, `/members/${foreign}/${suffix}`, owner, body)
      const unknown = await send(method, `/members/9999/${suffix}`, owner, body)
      expect(theirs.status).toBe(404)
      expect(theirs.body).toEqual(unknown.body)
    }
    expect((await rowOf(foreign)).role).toBe('member')
  })

  test('an admin cannot grant owner, change an owner or archive one; an owner can (C184)', async () => {
    const { org, owner, admin, member } = await team()
    const ownerRow = await memberIdOf(org, owner.id)
    const memberRow = await memberIdOf(org, member.id)
    for (const res of [
      await send('PATCH', `/members/${memberRow}/role`, admin, { role: 'owner' }),
      await send('PATCH', `/members/${ownerRow}/role`, admin, { role: 'member' }),
      await send('POST', `/members/${ownerRow}/archive`, admin),
    ]) {
      expect(res.status).toBe(403)
      expect(res.body).toMatchObject({ type: 'urn:tc96:problem:forbidden' })
    }
    expect((await rowOf(memberRow)).role).toBe('member')
    expect((await rowOf(ownerRow)).archivedAt).toBeNull()
    expect((await send('PATCH', `/members/${memberRow}/role`, owner, { role: 'owner' })).status).toBe(200)
  })

  test('a member can neither archive, unarchive nor change a role (C185)', async () => {
    const { org, admin, member } = await team()
    const adminRow = await memberIdOf(org, admin.id)
    for (const res of [
      await send('POST', `/members/${adminRow}/archive`, member),
      await send('POST', `/members/${adminRow}/unarchive`, member),
      await send('PATCH', `/members/${adminRow}/role`, member, { role: 'member' }),
    ]) {
      expect(res.status).toBe(403)
    }
    expect(await rowOf(adminRow)).toMatchObject({ role: 'admin', archivedAt: null })
  })

  test('a bad id or role is a 422', async () => {
    const { owner } = await team()
    expect((await send('POST', '/members/abc/archive', owner)).status).toBe(422)
    expect((await send('PATCH', '/members/1/role', owner, { role: 'king' })).status).toBe(422)
  })
})

describe('/users is closed by default', () => {
  test('lists and reads only the users of the caller workspace; another workspace user is the unknown 404', async () => {
    const { owner, admin } = await team()
    const other = await workspace('other')
    const stranger = await person('stranger')
    await join(other, stranger.id, 'member')

    const page = await get('/users', owner)
    expect(page.status).toBe(200)
    expect(page.body).toMatchObject({ total: 3, hasMore: false })
    expect((page.body as { items: { id: number }[] }).items.map((user) => user.id)).not.toContain(stranger.id)

    expect((await get(`/users/${admin.id}`, owner)).status).toBe(200)
    const foreign = await get(`/users/${stranger.id}`, owner)
    const unknown = await get('/users/9999', owner)
    expect(foreign.status).toBe(404)
    expect(foreign.body).toEqual(unknown.body)
  })

  test('a write touches only the own user; another id is a 404 and the user is unchanged', async () => {
    const { owner, admin } = await team()
    expect((await send('PATCH', `/users/${owner.id}`, owner, { name: 'Owner Renamed' })).body).toMatchObject({
      name: 'Owner Renamed',
    })
    const res = await send('PATCH', `/users/${admin.id}`, owner, { name: 'Taken Over' })
    expect(res.status).toBe(404)
    const [row] = await db.select().from(users).where(eq(users.id, admin.id))
    expect(row?.name).toBe('Person admin')
  })

  test('a 409 for an email in use does not echo the email', async () => {
    const { owner, admin } = await team()
    const res = await send('PATCH', `/users/${owner.id}`, owner, { email: 'admin@example.com' })
    expect(res.status).toBe(409)
    expect(JSON.stringify(res.body)).not.toContain('admin@example.com')
    expect(admin.id).toBeGreaterThan(0)
  })

  test('has no DELETE', async () => {
    const { owner, member } = await team()
    expect([404, 405]).toContain((await send('DELETE', `/users/${member.id}`, owner)).status)
    expect(await db.$count(users)).toBe(3)
  })
})

describe('GET /me', () => {
  test('answers the signed-in user, and 401 without a session', async () => {
    const ada = await person('ada')
    expect((await get('/me', ada)).body).toMatchObject({ id: ada.id, email: 'ada@example.com' })
    expect((await get('/me')).status).toBe(401)
  })
})
