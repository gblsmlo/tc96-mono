import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'bun:test'
import { members, organizations, users } from '@tc96/database/schemas'
import { and, eq, sql } from 'drizzle-orm'
import {
  createUser,
  getSessionUser,
  getUserById,
  listUsers,
  removeMember,
  type UpdateUserBody,
  updateUser,
} from '../src'
import { createTestDb } from '@tc96/database/testing'

// The repository on an in-memory PostgreSQL (PGlite): the SQL itself, so the unique email and the organization
// scope are tested as the database enforces them, not as a copy of them.

let db: Awaited<ReturnType<typeof createTestDb>>
let orgA: number
let orgB: number
beforeAll(async () => {
  db = await createTestDb()
})
beforeEach(async () => {
  await db.execute(sql`truncate table users, organizations restart identity cascade`)
  const rows = await db
    .insert(organizations)
    .values([
      { name: 'A', slug: 'a' },
      { name: 'B', slug: 'b' },
    ])
    .returning({ id: organizations.id })
  orgA = rows[0]?.id ?? 0
  orgB = rows[1]?.id ?? 0
})
afterAll(() => db.$client.close())

const ada = { name: 'Ada Lovelace', email: 'ada@example.com' }
const grace = { name: 'Grace Hopper', email: 'grace@example.com' }
// The roles as the api passes them; this package knows no role vocabulary of its own.
const OWNER = 'owner'
const MEMBER = 'member'

// Creates the user as a member of `organizationId` in a transaction, as the api does.
const create = async (user = ada, organizationId = orgA, role = MEMBER) => {
  const created = await db.transaction((tx) => createUser(tx, { user, organizationId, role }))
  if (!created) throw new Error(`setup: create ${user.email}`)
  return created
}
const join = (userId: number, organizationId: number, role = MEMBER) =>
  db.insert(members).values({ userId, organizationId, role })
// The actor defaults to the target itself, an owner when the target is one: the owner rule has its own tests.
const remove = (userId: number, organizationId = orgA, actorId = userId) =>
  db.transaction((tx) => removeMember(tx, { userId, organizationId, actorId, ownerRole: OWNER }))
// The target acting on itself: a member, and not an owner unless the target is one. The owner rule and an actor that
// is no longer a member have tests of their own.
const asSelf = (actorId: number) => ({ actorId, ownerRole: OWNER })
const membershipsOf = (userId: number) =>
  db.select({ organizationId: members.organizationId }).from(members).where(eq(members.userId, userId))

describe('createUser', () => {
  test('returns the user with an id and timestamps, member of the organization with the role given', async () => {
    const user = await create(ada, orgA, MEMBER)
    expect(user).toMatchObject(ada)
    expect(user.id).toBeGreaterThan(0)
    expect(user.createdAt).toBeInstanceOf(Date)
    expect(await db.select({ organizationId: members.organizationId, role: members.role }).from(members)).toEqual([
      { organizationId: orgA, role: MEMBER },
    ])
  })

  test('returns undefined when the email is taken, in any organization, and writes no membership', async () => {
    await create(ada, orgA)
    expect(
      await db.transaction((tx) =>
        createUser(tx, { user: { ...ada, name: 'Other' }, organizationId: orgB, role: MEMBER }),
      ),
    ).toBeUndefined()
    expect(await db.$count(members, eq(members.organizationId, orgB))).toBe(0)
  })
})

describe('listUsers', () => {
  test('pages the members of the organization in id order, counts them and says whether more follow', async () => {
    for (const n of [1, 2, 3]) await create({ name: `User ${n}`, email: `u${n}@example.com` })
    const first = await listUsers(db, { organizationId: orgA, limit: 2, offset: 0 })
    expect(first.items.map((u) => u.name)).toEqual(['User 1', 'User 2'])
    expect(first).toMatchObject({ total: 3, hasMore: true })
    const last = await listUsers(db, { organizationId: orgA, limit: 2, offset: 2 })
    expect(last.items.map((u) => u.name)).toEqual(['User 3'])
    expect(last.hasMore).toBe(false)
  })

  test('leaves out the users of another organization, from the items and from the total', async () => {
    await create(ada, orgA)
    const vera = await create({ name: 'Vera', email: 'vera@example.com' }, orgB)
    expect(await listUsers(db, { organizationId: orgA, limit: 20, offset: 0 })).toMatchObject({
      items: [expect.objectContaining({ email: ada.email })],
      total: 1,
      hasMore: false,
    })
    expect((await listUsers(db, { organizationId: orgB, limit: 20, offset: 0 })).items.map(({ id }) => id)).toEqual([
      vera.id,
    ])
  })

  test('lists a user of two organizations in both', async () => {
    const { id } = await create(ada, orgA)
    await join(id, orgB)
    for (const organizationId of [orgA, orgB])
      expect((await listUsers(db, { organizationId, limit: 20, offset: 0 })).total).toBe(1)
  })
})

describe('getUserById and getSessionUser', () => {
  test('getUserById returns a member, and undefined for an unknown id or a user of another organization', async () => {
    const { id } = await create(ada, orgA)
    expect(await getUserById(db, { id, organizationId: orgA })).toMatchObject(ada)
    expect(await getUserById(db, { id: 999, organizationId: orgA })).toBeUndefined()
    expect(await getUserById(db, { id, organizationId: orgB })).toBeUndefined()
  })

  test('getSessionUser reads the row with no scope, for the signed-in user itself', async () => {
    const [row] = await db.insert(users).values(ada).returning({ id: users.id })
    expect(await getSessionUser(db, row?.id ?? 0)).toMatchObject(ada)
    expect(await getSessionUser(db, 999)).toBeUndefined()
  })
})

describe('updateUser', () => {
  test('changes the name, keeps the email, and moves updatedAt', async () => {
    const created = await create()
    await Bun.sleep(5)
    const updated = await updateUser(db, {
      id: created.id,
      organizationId: orgA,
      ...asSelf(created.id),
      patch: { name: 'Ada King' },
    })
    expect(updated).toMatchObject({ name: 'Ada King', email: ada.email })
    if (typeof updated !== 'object') throw new Error('expected a user')
    expect(updated.updatedAt.getTime()).toBeGreaterThan(created.updatedAt.getTime())
  })

  test('never writes an email passed at runtime past the type, alone or beside the name (AUTHZ-01, L3b)', async () => {
    const created = await create()
    const smuggled = { name: 'Ada King', email: 'mallory@example.com' } as unknown as UpdateUserBody
    expect(
      await updateUser(db, { id: created.id, organizationId: orgA, ...asSelf(created.id), patch: smuggled }),
    ).toMatchObject({ name: 'Ada King', email: ada.email })
    // With no name there is nothing to write: Drizzle refuses the empty `set()`, which the contract's `{}` refusal
    // keeps the api from ever reaching.
    const emailOnly = { email: 'mallory@example.com' } as unknown as UpdateUserBody
    await expect(
      updateUser(db, { id: created.id, organizationId: orgA, ...asSelf(created.id), patch: emailOnly }),
    ).rejects.toThrow('No values to set')
    expect(
      await db.select({ name: users.name, email: users.email }).from(users).where(eq(users.id, created.id)),
    ).toEqual([{ name: 'Ada King', email: ada.email }])
  })

  test("is 'actor-not-member' when the actor is no longer a member of the organization, and changes nothing", async () => {
    const { id } = await create()
    const gone = await create(grace, orgB, 'admin')
    expect(await updateUser(db, { id, organizationId: orgA, ...asSelf(gone.id), patch: { name: 'Renamed' } })).toBe(
      'actor-not-member',
    )
    expect(await getUserById(db, { id, organizationId: orgA })).toMatchObject({ name: ada.name })
  })

  test("is 'owner-only' when a non-owner changes an owner; an owner may, and anyone may change a non-owner", async () => {
    const owner = await create(grace, orgA, OWNER)
    const admin = await create(ada, orgA, 'admin')
    const asAdmin = { actorId: admin.id, ownerRole: OWNER }
    expect(await updateUser(db, { id: owner.id, organizationId: orgA, ...asAdmin, patch: { name: 'Renamed' } })).toBe(
      'owner-only',
    )
    expect(await getUserById(db, { id: owner.id, organizationId: orgA })).toMatchObject({ name: grace.name })
    const asOwner = { actorId: owner.id, ownerRole: OWNER }
    expect(
      await updateUser(db, { id: admin.id, organizationId: orgA, ...asAdmin, patch: { name: 'Ada K.' } }),
    ).toMatchObject({ name: 'Ada K.' })
    expect(
      await updateUser(db, { id: owner.id, organizationId: orgA, ...asOwner, patch: { name: 'Grace H.' } }),
    ).toMatchObject({ name: 'Grace H.' })
  })

  test('returns undefined for an unknown id and for a user of another organization, which stays as it was', async () => {
    const actor = await create({ name: 'Adam', email: 'adam@example.com' }, orgA, 'admin')
    expect(
      await updateUser(db, { id: 999, organizationId: orgA, ...asSelf(actor.id), patch: { name: 'Nobody' } }),
    ).toBeUndefined()
    const vera = await create({ name: 'Vera', email: 'vera@example.com' }, orgB)
    expect(
      await updateUser(db, { id: vera.id, organizationId: orgA, ...asSelf(actor.id), patch: { name: 'Mallory' } }),
    ).toBeUndefined()
    expect(await getUserById(db, { id: vera.id, organizationId: orgB })).toMatchObject({ name: 'Vera' })
  })
})

describe('removeMember', () => {
  test('removes the membership only: the user and its other memberships stay', async () => {
    const owner = await create(grace, orgA, OWNER)
    const { id } = await create(ada, orgA)
    await join(id, orgB)
    expect(await remove(id)).toBe('removed')
    expect(await getUserById(db, { id, organizationId: orgA })).toBeUndefined()
    expect(await getSessionUser(db, id)).toMatchObject(ada)
    expect(await membershipsOf(id)).toEqual([{ organizationId: orgB }])
    expect(await membershipsOf(owner.id)).toEqual([{ organizationId: orgA }])
  })

  test("is 'not-member' for an unknown id and for a user of another organization", async () => {
    await create(grace, orgA, OWNER)
    const vera = await create({ name: 'Vera', email: 'vera@example.com' }, orgB)
    expect(await remove(999)).toBe('not-member')
    expect(await remove(vera.id)).toBe('not-member')
    expect(await membershipsOf(vera.id)).toEqual([{ organizationId: orgB }])
  })

  test("refuses the last owner with 'last-owner', and removes an owner when another one stays", async () => {
    const first = await create(grace, orgA, OWNER)
    expect(await remove(first.id)).toBe('last-owner')
    expect(await membershipsOf(first.id)).toEqual([{ organizationId: orgA }])

    // A comma-separated role that includes the owner counts as an owner.
    const second = await create(ada, orgA, `${OWNER},admin`)
    expect(await remove(first.id)).toBe('removed')
    expect(await remove(second.id)).toBe('last-owner')
  })

  test("is 'actor-not-member' when the actor was removed in between, and removes nothing", async () => {
    await create(grace, orgA, OWNER)
    const { id } = await create(ada, orgA)
    const gone = await create({ name: 'Adam', email: 'adam@example.com' }, orgB, 'admin')
    expect(await remove(id, orgA, gone.id)).toBe('actor-not-member')
    expect(await membershipsOf(id)).toEqual([{ organizationId: orgA }])
  })

  test("is 'owner-only' when a non-owner removes an owner, as Better Auth's remove-member; an owner may", async () => {
    const owner = await create(grace, orgA, OWNER)
    const coOwner = await create(ada, orgA, OWNER)
    const admin = await create({ name: 'Adam', email: 'adam@example.com' }, orgA, 'admin')
    expect(await remove(coOwner.id, orgA, admin.id)).toBe('owner-only')
    expect(await membershipsOf(coOwner.id)).toEqual([{ organizationId: orgA }])
    // An admin removes another non-owner; an owner removes an owner.
    const plain = await create({ name: 'Pat', email: 'pat@example.com' }, orgA)
    expect(await remove(plain.id, orgA, admin.id)).toBe('removed')
    expect(await remove(coOwner.id, orgA, owner.id)).toBe('removed')
  })

  test('an owner of another organization does not count', async () => {
    const owner = await create(grace, orgA, OWNER)
    const other = await create(ada, orgB, OWNER)
    await join(other.id, orgA)
    expect(await remove(owner.id)).toBe('last-owner')
    expect(await db.$count(members, and(eq(members.organizationId, orgA), eq(members.userId, owner.id)))).toBe(1)
  })
})
