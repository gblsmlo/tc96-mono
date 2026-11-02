import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'bun:test'
import { createHash } from 'node:crypto'
import { members, organizations, users } from '@tc96/database/schemas'
import { SEED_OWNER_EMAIL, SEED_WORKSPACE, seedWorkspace } from '@tc96/database/seeds'
import { createTestDb } from '@tc96/database/testing'
import { sql } from 'drizzle-orm'
import { createWorkspaceInput, createWorkspaceBody, memberResponse, resolveWorkspaceAccess } from '../src'

// Better Auth's scrypt costs seconds per call under load; this test checks the rows, not the hash.
const fastHash = async (password: string) => `fast$${createHash('sha256').update(password).digest('hex')}`

let db: Awaited<ReturnType<typeof createTestDb>>
beforeAll(async () => {
  db = await createTestDb()
})
beforeEach(async () => {
  await db.execute(sql`truncate table users, organizations restart identity cascade`)
})
afterAll(() => db.$client.close())

const user = async (email: string) => {
  const [row] = await db.insert(users).values({ name: email, email }).returning({ id: users.id })
  if (!row) throw new Error('setup: user')
  return row.id
}
const workspace = async (slug: string) => {
  const [row] = await db.insert(organizations).values({ name: slug, slug }).returning({ id: organizations.id })
  if (!row) throw new Error('setup: organization')
  return row.id
}
const join = (organizationId: number, userId: number, archived = false) =>
  db.insert(members).values({ organizationId, userId, role: 'member', archivedAt: archived ? new Date() : null })

describe('resolveWorkspaceAccess (ADR-0001 §4)', () => {
  test('I07: no membership is first_access', async () => {
    const userId = await user('a@example.com')
    expect(await resolveWorkspaceAccess(db, { userId, activeOrganizationId: null })).toEqual({ status: 'first_access' })
  })

  test('I07: only archived memberships is archived', async () => {
    const userId = await user('a@example.com')
    await join(await workspace('one'), userId, true)
    await join(await workspace('two'), userId, true)
    expect(await resolveWorkspaceAccess(db, { userId, activeOrganizationId: null })).toEqual({ status: 'archived' })
  })

  test("I07: the session's active membership is ready, with nothing to adopt", async () => {
    const userId = await user('a@example.com')
    const one = await workspace('one')
    const two = await workspace('two')
    await join(one, userId)
    await join(two, userId)
    const access = await resolveWorkspaceAccess(db, { userId, activeOrganizationId: two })
    expect(access).toMatchObject({ status: 'ready', workspace: { id: two, slug: 'two' }, role: 'member' })
    expect('adopt' in access).toBe(false)
  })

  test('I07: a single active membership is ready and adopted only when the session had none', async () => {
    const userId = await user('a@example.com')
    const one = await workspace('one')
    await join(one, userId)
    await join(await workspace('gone'), userId, true)
    expect(await resolveWorkspaceAccess(db, { userId, activeOrganizationId: null })).toMatchObject({
      status: 'ready',
      adopt: one,
    })
    expect(await resolveWorkspaceAccess(db, { userId, activeOrganizationId: one })).not.toHaveProperty('adopt')
  })

  test('I07: several active memberships and none matching is unresolved', async () => {
    const userId = await user('a@example.com')
    await join(await workspace('one'), userId)
    await join(await workspace('two'), userId)
    expect(await resolveWorkspaceAccess(db, { userId, activeOrganizationId: null })).toEqual({ status: 'unresolved' })
  })
})

describe('the workspace seed', () => {
  test('C35: passes the workspaces contract and resolves ready for its owner', async () => {
    const seeded = await seedWorkspace(db, { hashPassword: fastHash })
    expect(createWorkspaceInput.parse(SEED_WORKSPACE)).toEqual(SEED_WORKSPACE)
    expect(createWorkspaceBody.parse(SEED_WORKSPACE)).toEqual(SEED_WORKSPACE)
    expect(await resolveWorkspaceAccess(db, { userId: seeded.ownerId, activeOrganizationId: null })).toMatchObject({
      status: 'ready',
      role: 'owner',
      workspace: { slug: SEED_WORKSPACE.slug },
    })
    const rows = await db.select().from(users)
    expect(rows.find((row) => row.email === SEED_OWNER_EMAIL)?.id).toBe(seeded.ownerId)
    expect(await resolveWorkspaceAccess(db, { userId: seeded.archivedId, activeOrganizationId: null })).toEqual({
      status: 'archived',
    })
    expect(memberResponse.shape.role.options).toContain('owner')
  })
})
