import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'bun:test'
import { members, organizations, records, sessions, tasks, users } from '@tc96/database/schemas'
import { seedWorkspaces, type WorkspaceFixture } from '@tc96/database/testing'
import { createTestDb } from '@tc96/database/testing'
import { and, eq, sql } from 'drizzle-orm'
import {
  adoptWorkspace,
  archiveMember,
  createWorkspace,
  listMembers,
  renameWorkspace,
  resolveWorkspaceAccess,
  unarchiveMember,
  updateMemberRole,
} from '../src'

// The repository on PGlite: the SQL itself. A race between connections needs real Postgres (postgres.test.ts).

let db: Awaited<ReturnType<typeof createTestDb>>
let a: WorkspaceFixture
let b: WorkspaceFixture
beforeAll(async () => {
  db = await createTestDb()
})
beforeEach(async () => {
  await db.execute(sql`truncate table users, organizations restart identity cascade`)
  ;({ a, b } = await seedWorkspaces(db))
})
afterAll(() => db.$client.close())

const scopeOf = (w: WorkspaceFixture, userId = w.ownerId) => ({ organizationId: w.organizationId, userId })
const memberIdOf = async (w: WorkspaceFixture, userId: number) => {
  const [row] = await db
    .select({ id: members.id })
    .from(members)
    .where(and(eq(members.organizationId, w.organizationId), eq(members.userId, userId)))
  if (!row) throw new Error('setup: member')
  return row.id
}
const rowOf = async (id: number) => {
  const [row] = await db.select().from(members).where(eq(members.id, id))
  if (!row) throw new Error('setup: row')
  return row
}
const newUser = async (email: string) => {
  const [user] = await db.insert(users).values({ name: email, email }).returning({ id: users.id })
  if (!user) throw new Error('setup: user')
  return user.id
}
const newSession = async (userId: number, token = `t${userId}${Math.random()}`) => {
  const [row] = await db
    .insert(sessions)
    .values({ userId, token, expiresAt: new Date(Date.now() + 60_000) })
    .returning({ id: sessions.id, activeOrganizationId: sessions.activeOrganizationId })
  if (!row) throw new Error('setup: session')
  return row
}

describe('createWorkspace', () => {
  test('C26: one workspace, one owner membership, active on the session', async () => {
    const userId = await newUser('new@example.com')
    const session = await newSession(userId)
    const result = await createWorkspace(db, { userId, name: 'Estúdio Novo', slug: 'estudio-novo' })
    expect(result).toMatchObject({ name: 'Estúdio Novo', slug: 'estudio-novo' })
    const rows = await db.select().from(members).where(eq(members.userId, userId))
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ role: 'owner', archivedAt: null })
    const [after] = await db.select().from(sessions).where(eq(sessions.id, session.id))
    expect(after?.activeOrganizationId).toBe(typeof result === 'object' ? result.id : -1)
  })

  test('C27: a taken slug answers slug-taken and writes nothing', async () => {
    const userId = await newUser('new@example.com')
    const before = await db.$count(organizations)
    expect(await createWorkspace(db, { userId, name: 'Outro', slug: a.slug })).toBe('slug-taken')
    expect(await db.$count(organizations)).toBe(before)
    expect(await db.$count(members, eq(members.userId, userId))).toBe(0)
  })

  test('C28: a second create by the same user answers already-has-workspace', async () => {
    const userId = await newUser('new@example.com')
    expect(await createWorkspace(db, { userId, name: 'Primeiro', slug: 'primeiro' })).toMatchObject({
      slug: 'primeiro',
    })
    expect(await createWorkspace(db, { userId, name: 'Segundo', slug: 'segundo' })).toBe('already-has-workspace')
    expect(await db.$count(organizations, eq(organizations.slug, 'segundo'))).toBe(0)
  })

  test('C28: two concurrent creates leave one workspace and one membership', async () => {
    const userId = await newUser('new@example.com')
    const results = await Promise.all([
      createWorkspace(db, { userId, name: 'Primeiro', slug: 'primeiro' }),
      createWorkspace(db, { userId, name: 'Segundo', slug: 'segundo' }),
    ])
    expect(results.filter((r) => typeof r === 'object')).toHaveLength(1)
    expect(results).toContain('already-has-workspace')
    expect(await db.$count(members, eq(members.userId, userId))).toBe(1)
    expect(await db.$count(organizations)).toBe(3)
  })

  test('AC-52: no record is written on creation', async () => {
    const userId = await newUser('new@example.com')
    await createWorkspace(db, { userId, name: 'Estúdio', slug: 'estudio' })
    expect(await db.$count(records)).toBe(0)
  })
})

describe('archive and unarchive', () => {
  test('C29: archive sets archivedAt, a repeat keeps it, and nothing the member owns goes', async () => {
    const memberId = await memberIdOf(a, a.memberId)
    const [record] = await db
      .insert(records)
      .values({ type: 'task', organizationId: a.organizationId })
      .returning({ id: records.id })
    if (!record) throw new Error('setup: record')
    await db
      .insert(tasks)
      .values({ id: record.id, organizationId: a.organizationId, title: 'Ligar', createdByUserId: a.memberId })

    const first = await archiveMember(db, scopeOf(a), { actorRole: 'owner', memberId })
    expect(first).toMatchObject({ id: memberId, archivedAt: expect.any(Date) })
    const instant = (await rowOf(memberId)).archivedAt
    await Bun.sleep(5)
    await archiveMember(db, scopeOf(a), { actorRole: 'owner', memberId })
    expect((await rowOf(memberId)).archivedAt).toEqual(instant)

    expect(await db.$count(users, eq(users.id, a.memberId))).toBe(1)
    expect(await db.$count(tasks, eq(tasks.createdByUserId, a.memberId))).toBe(1)
  })

  test('C30: unarchive clears archivedAt and access resolves ready again', async () => {
    const memberId = await memberIdOf(a, a.archivedId)
    expect((await resolveWorkspaceAccess(db, { userId: a.archivedId, activeOrganizationId: null })).status).toBe(
      'archived',
    )
    const result = await unarchiveMember(db, scopeOf(a), { actorRole: 'admin', memberId })
    expect(result).toMatchObject({ archivedAt: null })
    expect(await resolveWorkspaceAccess(db, { userId: a.archivedId, activeOrganizationId: null })).toMatchObject({
      status: 'ready',
      role: 'member',
    })
  })
})

describe('last owner', () => {
  test('C31: with one active owner and one archived owner, neither lowering nor archiving the active one', async () => {
    const second = await memberIdOf(a, a.secondOwnerId)
    await archiveMember(db, scopeOf(a), { actorRole: 'owner', memberId: second })
    const owner = await memberIdOf(a, a.ownerId)
    expect(await updateMemberRole(db, scopeOf(a), { actorRole: 'owner', memberId: owner, role: 'admin' })).toBe(
      'last-owner',
    )
    expect(await archiveMember(db, scopeOf(a), { actorRole: 'owner', memberId: owner })).toBe('last-owner')
    expect(await rowOf(owner)).toMatchObject({ role: 'owner', archivedAt: null })
  })

  test('C31: with two active owners, one lowers the other, then archives it', async () => {
    const second = await memberIdOf(a, a.secondOwnerId)
    expect(
      await updateMemberRole(db, scopeOf(a), { actorRole: 'owner', memberId: second, role: 'admin' }),
    ).toMatchObject({ role: 'admin' })
    expect(await archiveMember(db, scopeOf(a), { actorRole: 'owner', memberId: second })).toMatchObject({
      archivedAt: expect.any(Date),
    })
  })
})

describe('roles', () => {
  test('C32: a role change is read back on the next resolve', async () => {
    const memberId = await memberIdOf(a, a.memberId)
    await updateMemberRole(db, scopeOf(a), { actorRole: 'owner', memberId, role: 'admin' })
    expect(await resolveWorkspaceAccess(db, { userId: a.memberId, activeOrganizationId: null })).toMatchObject({
      status: 'ready',
      role: 'admin',
    })
    await updateMemberRole(db, scopeOf(a, a.adminId), { actorRole: 'admin', memberId, role: 'member' })
    expect(await resolveWorkspaceAccess(db, { userId: a.memberId, activeOrganizationId: null })).toMatchObject({
      role: 'member',
    })
  })

  test('C173: an admin cannot grant owner, change an owner or archive an owner', async () => {
    const admin = scopeOf(a, a.adminId)
    const memberId = await memberIdOf(a, a.memberId)
    const owner = await memberIdOf(a, a.secondOwnerId)
    expect(await updateMemberRole(db, admin, { actorRole: 'admin', memberId, role: 'owner' })).toBe('forbidden')
    expect(await updateMemberRole(db, admin, { actorRole: 'admin', memberId: owner, role: 'member' })).toBe('forbidden')
    expect(await archiveMember(db, admin, { actorRole: 'admin', memberId: owner })).toBe('forbidden')
    expect((await rowOf(memberId)).role).toBe('member')
    expect(await rowOf(owner)).toMatchObject({ role: 'owner', archivedAt: null })
  })

  test('C173: an owner does each of them', async () => {
    const memberId = await memberIdOf(a, a.memberId)
    const owner = await memberIdOf(a, a.secondOwnerId)
    expect(await updateMemberRole(db, scopeOf(a), { actorRole: 'owner', memberId, role: 'owner' })).toMatchObject({
      role: 'owner',
    })
    expect(
      await updateMemberRole(db, scopeOf(a), { actorRole: 'owner', memberId: owner, role: 'admin' }),
    ).toMatchObject({ role: 'admin' })
    expect(await archiveMember(db, scopeOf(a), { actorRole: 'owner', memberId })).toMatchObject({
      archivedAt: expect.any(Date),
    })
  })

  test('C174: a member manages nothing', async () => {
    const actor = scopeOf(a, a.memberId)
    const target = await memberIdOf(a, a.adminId)
    const archived = await memberIdOf(a, a.archivedId)
    expect(await archiveMember(db, actor, { actorRole: 'member', memberId: target })).toBe('forbidden')
    expect(await unarchiveMember(db, actor, { actorRole: 'member', memberId: archived })).toBe('forbidden')
    expect(await updateMemberRole(db, actor, { actorRole: 'member', memberId: target, role: 'member' })).toBe(
      'forbidden',
    )
    expect(await rowOf(target)).toMatchObject({ role: 'admin', archivedAt: null })
    expect((await rowOf(archived)).archivedAt).not.toBeNull()
  })
})

describe('another workspace', () => {
  test("C33: archive, unarchive and role change on B's member answer not-found, B unchanged", async () => {
    const target = await memberIdOf(b, b.memberId)
    const archived = await memberIdOf(b, b.archivedId)
    const before = await db.select().from(members).where(eq(members.organizationId, b.organizationId))
    expect(await archiveMember(db, scopeOf(a), { actorRole: 'owner', memberId: target })).toBe('not-found')
    expect(await unarchiveMember(db, scopeOf(a), { actorRole: 'owner', memberId: archived })).toBe('not-found')
    expect(await updateMemberRole(db, scopeOf(a), { actorRole: 'owner', memberId: target, role: 'admin' })).toBe(
      'not-found',
    )
    expect(await db.select().from(members).where(eq(members.organizationId, b.organizationId))).toEqual(before)
  })

  test('listMembers reads only the scope workspace, archived included', async () => {
    const list = await listMembers(db, scopeOf(a))
    const byId = (x: number, y: number) => x - y
    expect(list.map((m) => m.user.id).sort(byId)).toEqual(
      [a.ownerId, a.secondOwnerId, a.adminId, a.memberId, a.archivedId].sort(byId),
    )
    expect(list.find((m) => m.user.id === a.archivedId)?.archivedAt).toBeInstanceOf(Date)
    expect(Object.keys(list[0]?.user ?? {}).sort()).toEqual(['email', 'id', 'name'])
  })
})

describe('renameWorkspace', () => {
  test('C34: an owner or an admin renames, trimmed upstream, the slug kept', async () => {
    expect(await renameWorkspace(db, scopeOf(a), { actorRole: 'owner', name: 'Novo Nome' })).toEqual({
      id: a.organizationId,
      name: 'Novo Nome',
      slug: a.slug,
    })
    expect(await renameWorkspace(db, scopeOf(a, a.adminId), { actorRole: 'admin', name: 'Outro' })).toMatchObject({
      name: 'Outro',
      slug: a.slug,
    })
  })

  test('C34: a member is forbidden and the name stays', async () => {
    expect(await renameWorkspace(db, scopeOf(a, a.memberId), { actorRole: 'member', name: 'X Y' })).toBe('forbidden')
    const [row] = await db.select().from(organizations).where(eq(organizations.id, a.organizationId))
    expect(row?.name).toBe(`Workspace ${a.slug}`)
  })

  test("C34: B's id under A's user answers not-found and B is unchanged", async () => {
    expect(await renameWorkspace(db, scopeOf(b, a.ownerId), { actorRole: 'owner', name: 'Invasão' })).toBe('not-found')
    const [row] = await db.select().from(organizations).where(eq(organizations.id, b.organizationId))
    expect(row?.name).toBe(`Workspace ${b.slug}`)
  })
})

describe('adoptWorkspace', () => {
  test('writes the workspace into the session of an active member only', async () => {
    const session = await newSession(a.ownerId)
    await adoptWorkspace(db, { sessionId: String(session.id), organizationId: b.organizationId })
    expect((await newSessionRow(session.id)).activeOrganizationId).toBeNull()
    await adoptWorkspace(db, { sessionId: String(session.id), organizationId: a.organizationId })
    expect((await newSessionRow(session.id)).activeOrganizationId).toBe(a.organizationId)
  })
})

const newSessionRow = async (id: number) => {
  const [row] = await db.select().from(sessions).where(eq(sessions.id, id))
  if (!row) throw new Error('setup: session row')
  return row
}
