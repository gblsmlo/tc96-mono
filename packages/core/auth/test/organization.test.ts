import { afterEach, describe, expect, test } from 'bun:test'
import { accounts, members, organizations, users } from '@tc96/database/schemas'
import { createTestDb, seedWorkspaces } from '@tc96/database/testing'
import { organization } from 'better-auth/plugins/organization'
import { and, eq } from 'drizzle-orm'
import { MEMBERSHIP_LIMIT } from '../src'
import { createTestAuth } from '../src/testing'

// The organization plugin as the workspace: its rules (ADR-0001 §1) and its closed HTTP surface (§7), on PGlite.

const origin = 'http://localhost:3000'
const password = 'correct horse battery'
const open: Array<() => Promise<void>> = []
afterEach(async () => {
  await Promise.all(open.splice(0).map((close) => close()))
})

async function setup(options: Parameters<typeof createTestAuth>[1] = {}) {
  const db = await createTestDb()
  open.push(() => db.$client.close())
  const auth = createTestAuth(db, options)
  const { a, b } = await seedWorkspaces(db)
  const hash = (await auth.$context).password.hash
  // The fixture's users have no account: give the one that signs in a password.
  const signIn = async (userId: number) => {
    const [user] = await db.select().from(users).where(eq(users.id, userId))
    if (!user) throw new Error('setup: no user')
    await db
      .insert(accounts)
      .values({ accountId: String(userId), providerId: 'credential', userId, password: await hash(password) })
    const res = await auth.api.signInEmail({ body: { email: user.email, password }, asResponse: true })
    const cookie = res.headers.get('set-cookie')
    if (res.status !== 200 || !cookie) throw new Error('setup: sign-in failed')
    return new Headers({ cookie, origin })
  }
  const memberIdOf = async (userId: number) => {
    const [row] = await db.select({ id: members.id }).from(members).where(eq(members.userId, userId))
    if (!row) throw new Error('setup: no member')
    return String(row.id)
  }
  const request = (path: string, init: { method?: string; headers: Headers; body?: unknown }) =>
    auth.handler(
      new Request(`${origin}/api/auth${path}`, {
        method: init.method ?? 'POST',
        headers: init.headers.has('content-type')
          ? init.headers
          : new Headers([...init.headers, ['content-type', 'application/json']]),
        body: init.body === undefined ? undefined : JSON.stringify(init.body),
      }),
    )
  return { db, auth, a, b, signIn, memberIdOf, request }
}

const addUsers = async (
  db: Awaited<ReturnType<typeof setup>>['db'],
  organizationId: number,
  count: number,
  archived: number,
) => {
  const ids: number[] = []
  for (let i = 0; i < count; i++) {
    const [user] = await db
      .insert(users)
      .values({ name: `Extra ${i}`, email: `extra-${organizationId}-${i}@example.com` })
      .returning({ id: users.id })
    if (!user) throw new Error('setup: user')
    await db.insert(members).values({ organizationId, userId: user.id, archivedAt: i < archived ? new Date() : null })
    ids.push(user.id)
  }
  return ids
}

const newUser = async (db: Awaited<ReturnType<typeof setup>>['db'], label: string) => {
  const [user] = await db
    .insert(users)
    .values({ name: `New ${label}`, email: `${label}@example.com` })
    .returning({ id: users.id })
  if (!user) throw new Error('setup: user')
  return String(user.id)
}

describe('membership limit', () => {
  test('C21 accepts a 25th member counting 3 archived, refuses a 26th, and the count stays 25', async () => {
    const { db, auth, a } = await setup()
    // 5 fixture members (1 archived) + 19 more, 2 of them archived: 24 rows, 3 archived.
    await addUsers(db, a.organizationId, 19, 2)
    const count = () => db.$count(members, eq(members.organizationId, a.organizationId))
    expect(await count()).toBe(MEMBERSHIP_LIMIT - 1)

    const add = async (label: string) =>
      auth.api.addMember({
        body: { userId: await newUser(db, label), role: 'member', organizationId: String(a.organizationId) },
      })
    await add('twenty-fifth')
    expect(await count()).toBe(MEMBERSHIP_LIMIT)
    await expect(add('twenty-sixth')).rejects.toMatchObject({ statusCode: 403 })
    expect(await count()).toBe(MEMBERSHIP_LIMIT)
  })
})

describe('the closed plugin surface', () => {
  test('C22 an owner cannot change the slug over HTTP (404), nor server-side', async () => {
    const { db, auth, a, signIn, request } = await setup()
    const headers = await signIn(a.ownerId)
    const res = await request('/organization/update', {
      headers,
      body: { organizationId: String(a.organizationId), data: { slug: 'taken-over' } },
    })
    expect(res.status).toBe(404)

    await expect(
      auth.api.updateOrganization({
        headers,
        body: { organizationId: String(a.organizationId), data: { slug: 'taken-over' } },
      }),
    ).rejects.toMatchObject({ statusCode: 400 })
    await auth.api.updateOrganization({
      headers,
      body: { organizationId: String(a.organizationId), data: { name: 'Renamed' } },
    })
    const [row] = await db.select().from(organizations).where(eq(organizations.id, a.organizationId))
    expect(row).toMatchObject({ slug: a.slug, name: 'Renamed' })
  })

  test('C23 remove-member answers 404 over HTTP and the membership remains; server-side it is refused', async () => {
    const { db, auth, a, signIn, memberIdOf, request } = await setup()
    const headers = await signIn(a.ownerId)
    const memberId = await memberIdOf(a.memberId)
    const body = { memberIdOrEmail: memberId, organizationId: String(a.organizationId) }

    expect((await request('/organization/remove-member', { headers, body })).status).toBe(404)
    await expect(auth.api.removeMember({ headers, body })).rejects.toMatchObject({ statusCode: 403 })
    expect(await db.$count(members, eq(members.userId, a.memberId))).toBe(1)
  })

  test('leaveOrganization is refused server-side, and the membership row stays', async () => {
    const { db, auth, a, signIn, request } = await setup()
    const leave = async (userId: number) => {
      const headers = await signIn(userId)
      const body = { organizationId: String(a.organizationId) }
      await expect(auth.api.leaveOrganization({ headers, body })).rejects.toMatchObject({ statusCode: 403 })
      expect((await request('/organization/leave', { headers, body })).status).toBe(404)
      expect(await db.$count(members, eq(members.userId, userId))).toBe(1)
    }
    await leave(a.memberId)
    // The only active owner (second owner archived) cannot leave either.
    await db.update(members).set({ archivedAt: new Date() }).where(eq(members.userId, a.secondOwnerId))
    await leave(a.ownerId)
  })

  test('C24 the last active owner is not demoted; with two active owners it is; HTTP answers 404', async () => {
    const { db, auth, a, signIn, memberIdOf, request } = await setup()
    const headers = await signIn(a.ownerId)
    const ownerMemberId = await memberIdOf(a.ownerId)
    const role = (userId: number) =>
      db
        .select({ role: members.role })
        .from(members)
        .where(and(eq(members.userId, userId), eq(members.organizationId, a.organizationId)))
        .then((rows) => rows[0]?.role)
    const demote = () =>
      auth.api.updateMemberRole({
        headers,
        body: { memberId: ownerMemberId, role: 'admin', organizationId: String(a.organizationId) },
      })

    // The second owner is archived: the plugin still counts two owner rows, only one is active.
    await db.update(members).set({ archivedAt: new Date() }).where(eq(members.userId, a.secondOwnerId))
    await expect(demote()).rejects.toMatchObject({ statusCode: 400 })
    expect(await role(a.ownerId)).toBe('owner')

    const http = await request('/organization/update-member-role', {
      headers,
      body: { memberId: ownerMemberId, role: 'admin', organizationId: String(a.organizationId) },
    })
    expect(http.status).toBe(404)
    expect(await role(a.ownerId)).toBe('owner')

    await db.update(members).set({ archivedAt: null }).where(eq(members.userId, a.secondOwnerId))
    await demote()
    expect(await role(a.ownerId)).toBe('admin')
  })

  test('I06 every plugin path answers 404 to a signed-in owner, while a server-side call still works', async () => {
    const { auth, a, signIn, request } = await setup()
    const headers = await signIn(a.ownerId)
    const endpoints = Object.values(organization().endpoints).flatMap((endpoint) =>
      typeof endpoint.path === 'string' ? [endpoint as typeof endpoint & { path: string }] : [],
    )
    const paths = endpoints.map((endpoint) => endpoint.path)
    expect(paths).toEqual(
      expect.arrayContaining(['/organization/create', '/organization/delete', '/organization/update']),
    )
    expect(paths.length).toBeGreaterThan(15)

    for (const endpoint of endpoints) {
      const methods = [endpoint.options.method].flat() as string[]
      for (const method of methods) {
        if (method === '*') continue
        const res = await request(endpoint.path, {
          method,
          headers,
          body: method === 'GET' ? undefined : {},
        })
        expect(res.status, `${method} ${endpoint.path}`).toBe(404)
      }
    }
    // The control: the same signed-in request reaches an open path.
    expect((await request('/get-session', { method: 'GET', headers })).status).toBe(200)

    const full = await auth.api.getFullOrganization({ headers, query: { organizationId: String(a.organizationId) } })
    expect(full).toMatchObject({ slug: a.slug })
  })

  test('creates no organization through the plugin, nor deletes one', async () => {
    const { db, auth, a, signIn } = await setup()
    const headers = await signIn(a.ownerId)
    await expect(auth.api.createOrganization({ headers, body: { name: 'Mine', slug: 'mine' } })).rejects.toMatchObject({
      statusCode: 403,
    })
    await expect(
      auth.api.deleteOrganization({ headers, body: { organizationId: String(a.organizationId) } }),
    ).rejects.toThrow()
    expect(await db.$count(organizations)).toBe(2)
  })
})

describe('cookie domain and trusted origins', () => {
  const ada = { name: 'Ada Lovelace', email: 'ada@example.com', password }

  test('a cookieDomain scopes the session cookie to it; absent keeps it host-only', async () => {
    const withDomain = await setup({ cookieDomain: 'example.com' })
    const shared = await withDomain.auth.api.signUpEmail({ body: ada, asResponse: true })
    expect(shared.headers.get('set-cookie')).toMatch(/Domain=example\.com/i)

    const hostOnly = await setup()
    const own = await hostOnly.auth.api.signUpEmail({ body: ada, asResponse: true })
    expect(own.headers.get('set-cookie')).toContain('better-auth.session_token')
    expect(own.headers.get('set-cookie')).not.toMatch(/Domain=/i)
  })

  test('trustedOrigins is what the caller passes, besides the api own origin', async () => {
    const { auth } = await setup({ trustedOrigins: ['http://localhost:5000'] })
    // Better Auth skips the origin check under NODE_ENV=test, so the resolved list is what is pinned.
    const { trustedOrigins } = await auth.$context
    expect([...trustedOrigins].sort()).toEqual([origin, 'http://localhost:5000'])
  })
})
