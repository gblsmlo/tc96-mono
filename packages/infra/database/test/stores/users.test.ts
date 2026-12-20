import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'bun:test'
import {
  createUser,
  getSessionUser,
  getUserById,
  listUsers,
  removeMember,
  type UpdateUserBody,
  type UsersGateway,
  updateUser,
  userResponse,
} from '@tc96/users'
import { and, eq, sql } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/pglite'
import * as schema from '../../src/schemas'
import { members, organizations, users } from '../../src/schemas'
import { createMembershipStore, createUserStore } from '../../src/stores'
import { createTestDb } from '../../src/testing'

// The users store on an in-memory PostgreSQL (PGlite), run through the real use-cases of @tc96/users (an
// infra test composes the domain it implements): the SQL itself, so the unique email, the organization scope and the
// owner rules are tested as the database answers them, not as a copy of them.

let db: Awaited<ReturnType<typeof createTestDb>>
let store: UsersGateway
let orgA: number
let orgB: number
beforeAll(async () => {
  db = await createTestDb()
  store = createUserStore(db, createMembershipStore)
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

// Creates the user as a member of `organizationId`, as the api does (the use-case opens the transaction).
const create = async (user = ada, organizationId = orgA, role = MEMBER) => {
  const created = await createUser(store, { user, organizationId, role })
  if (created === 'email-taken') throw new Error(`setup: create ${user.email}`)
  return created
}
const join = (userId: number, organizationId: number, role = MEMBER) =>
  db.insert(members).values({ userId, organizationId, role })
// The actor is always named: removing oneself is refused before any lock ('self').
const remove = (userId: number, organizationId: number, actorId: number) =>
  removeMember(store, { userId, organizationId, actorId, ownerRole: OWNER })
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

  test("returns 'email-taken' when the email is in use, in any organization, and writes no membership", async () => {
    await create(ada, orgA)
    expect(await createUser(store, { user: { ...ada, name: 'Other' }, organizationId: orgB, role: MEMBER })).toBe(
      'email-taken',
    )
    expect(await db.$count(members, eq(members.organizationId, orgB))).toBe(0)
  })
})

describe('listUsers', () => {
  test('pages the members of the organization in id order, counts them and says whether more follow', async () => {
    for (const n of [1, 2, 3]) await create({ name: `User ${n}`, email: `u${n}@example.com` })
    const first = await listUsers(store, { organizationId: orgA, limit: 2, offset: 0 })
    expect(first.items.map((u) => u.name)).toEqual(['User 1', 'User 2'])
    expect(first).toMatchObject({ total: 3, hasMore: true })
    const last = await listUsers(store, { organizationId: orgA, limit: 2, offset: 2 })
    expect(last.items.map((u) => u.name)).toEqual(['User 3'])
    expect(last.hasMore).toBe(false)
  })

  test('leaves out the users of another organization, from the items and from the total', async () => {
    await create(ada, orgA)
    const vera = await create({ name: 'Vera', email: 'vera@example.com' }, orgB)
    expect(await listUsers(store, { organizationId: orgA, limit: 20, offset: 0 })).toMatchObject({
      items: [expect.objectContaining({ email: ada.email })],
      total: 1,
      hasMore: false,
    })
    expect((await listUsers(store, { organizationId: orgB, limit: 20, offset: 0 })).items.map(({ id }) => id)).toEqual([
      vera.id,
    ])
  })

  test('lists a user of two organizations in both', async () => {
    const { id } = await create(ada, orgA)
    await join(id, orgB)
    for (const organizationId of [orgA, orgB])
      expect((await listUsers(store, { organizationId, limit: 20, offset: 0 })).total).toBe(1)
  })
})

describe('getUserById and getSessionUser', () => {
  test('getUserById returns a member, and undefined for an unknown id or a user of another organization', async () => {
    const { id } = await create(ada, orgA)
    expect(await getUserById(store, { id, organizationId: orgA })).toMatchObject(ada)
    expect(await getUserById(store, { id: 999, organizationId: orgA })).toBeUndefined()
    expect(await getUserById(store, { id, organizationId: orgB })).toBeUndefined()
  })

  test('getSessionUser reads the row with no scope, for the signed-in user itself', async () => {
    const [row] = await db.insert(users).values(ada).returning({ id: users.id })
    expect(await getSessionUser(store, row?.id ?? 0)).toMatchObject(ada)
    expect(await getSessionUser(store, 999)).toBeUndefined()
  })
})

describe('updateUser', () => {
  test('changes the name, keeps the email, and moves updatedAt', async () => {
    const created = await create()
    await Bun.sleep(5)
    const updated = await updateUser(store, {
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
      await updateUser(store, { id: created.id, organizationId: orgA, ...asSelf(created.id), patch: smuggled }),
    ).toMatchObject({ name: 'Ada King', email: ada.email })
    // With no name there is nothing to write: Drizzle refuses the empty `set()`, which the contract's `{}` refusal
    // keeps the api from ever reaching.
    const emailOnly = { email: 'mallory@example.com' } as unknown as UpdateUserBody
    await expect(
      updateUser(store, { id: created.id, organizationId: orgA, ...asSelf(created.id), patch: emailOnly }),
    ).rejects.toThrow('No values to set')
    expect(
      await db.select({ name: users.name, email: users.email }).from(users).where(eq(users.id, created.id)),
    ).toEqual([{ name: 'Ada King', email: ada.email }])
  })

  test("is 'actor-not-member' when the actor is no longer a member of the organization, and changes nothing", async () => {
    const { id } = await create()
    const gone = await create(grace, orgB, 'admin')
    expect(await updateUser(store, { id, organizationId: orgA, ...asSelf(gone.id), patch: { name: 'Renamed' } })).toBe(
      'actor-not-member',
    )
    expect(await getUserById(store, { id, organizationId: orgA })).toMatchObject({ name: ada.name })
  })

  test("is 'owner-only' when a non-owner changes an owner; an owner may, and anyone may change a non-owner", async () => {
    const owner = await create(grace, orgA, OWNER)
    const admin = await create(ada, orgA, 'admin')
    const asAdmin = { actorId: admin.id, ownerRole: OWNER }
    expect(
      await updateUser(store, { id: owner.id, organizationId: orgA, ...asAdmin, patch: { name: 'Renamed' } }),
    ).toBe('owner-only')
    expect(await getUserById(store, { id: owner.id, organizationId: orgA })).toMatchObject({ name: grace.name })
    const asOwner = { actorId: owner.id, ownerRole: OWNER }
    expect(
      await updateUser(store, { id: admin.id, organizationId: orgA, ...asAdmin, patch: { name: 'Ada K.' } }),
    ).toMatchObject({ name: 'Ada K.' })
    expect(
      await updateUser(store, { id: owner.id, organizationId: orgA, ...asOwner, patch: { name: 'Grace H.' } }),
    ).toMatchObject({ name: 'Grace H.' })
  })

  test('returns undefined for an unknown id and for a user of another organization, which stays as it was', async () => {
    const actor = await create({ name: 'Adam', email: 'adam@example.com' }, orgA, 'admin')
    expect(
      await updateUser(store, { id: 999, organizationId: orgA, ...asSelf(actor.id), patch: { name: 'Nobody' } }),
    ).toBeUndefined()
    const vera = await create({ name: 'Vera', email: 'vera@example.com' }, orgB)
    expect(
      await updateUser(store, { id: vera.id, organizationId: orgA, ...asSelf(actor.id), patch: { name: 'Mallory' } }),
    ).toBeUndefined()
    expect(await getUserById(store, { id: vera.id, organizationId: orgB })).toMatchObject({ name: 'Vera' })
  })
})

describe('removeMember', () => {
  test('removes the membership only: the user and its other memberships stay', async () => {
    const owner = await create(grace, orgA, OWNER)
    const { id } = await create(ada, orgA)
    await join(id, orgB)
    expect(await remove(id, orgA, owner.id)).toBe('removed')
    expect(await getUserById(store, { id, organizationId: orgA })).toBeUndefined()
    expect(await getSessionUser(store, id)).toMatchObject(ada)
    expect(await membershipsOf(id)).toEqual([{ organizationId: orgB }])
    expect(await membershipsOf(owner.id)).toEqual([{ organizationId: orgA }])
  })

  test("is 'not-member' for an unknown id and for a user of another organization", async () => {
    const owner = await create(grace, orgA, OWNER)
    const vera = await create({ name: 'Vera', email: 'vera@example.com' }, orgB)
    expect(await remove(999, orgA, owner.id)).toBe('not-member')
    expect(await remove(vera.id, orgA, owner.id)).toBe('not-member')
    expect(await membershipsOf(vera.id)).toEqual([{ organizationId: orgB }])
  })

  test("refuses removing oneself with 'self', the last owner included; another owner removes an owner", async () => {
    const first = await create(grace, orgA, OWNER)
    expect(await remove(first.id, orgA, first.id)).toBe('self')
    expect(await membershipsOf(first.id)).toEqual([{ organizationId: orgA }])

    // A comma-separated role that includes the owner counts as an owner, so it may remove an owner.
    const second = await create(ada, orgA, `${OWNER},admin`)
    expect(await remove(first.id, orgA, second.id)).toBe('removed')
    expect(await remove(second.id, orgA, second.id)).toBe('self')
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

  test('an owner of another organization is not an owner here', async () => {
    const owner = await create(grace, orgA, OWNER)
    const other = await create(ada, orgB, OWNER)
    await join(other.id, orgA)
    expect(await remove(owner.id, orgA, other.id)).toBe('owner-only')
    expect(await db.$count(members, and(eq(members.organizationId, orgA), eq(members.userId, owner.id)))).toBe(1)
  })
})

describe('what the store answers', () => {
  test('every function that returns a user returns only the public fields of userResponse', async () => {
    const fields = Object.keys(userResponse.shape).sort()
    const created = await create()
    const answers = {
      createUser: created,
      getUserById: await getUserById(store, { id: created.id, organizationId: orgA }),
      getSessionUser: await getSessionUser(store, created.id),
      listUsers: (await listUsers(store, { organizationId: orgA, limit: 1, offset: 0 })).items[0],
      updateUser: await updateUser(store, {
        id: created.id,
        organizationId: orgA,
        ...asSelf(created.id),
        patch: { name: 'Ada King' },
      }),
    }
    for (const [name, user] of Object.entries(answers)) {
      expect(Object.keys(user ?? {}).sort(), name).toEqual(fields)
    }
  })

  // PGlite has one connection, so no test here can make two transactions wait on each other: the lock is proved by
  // the SQL the store sends. `for update` makes the rule and the write see the same roles; `order by members.id`
  // makes every caller lock in the same order, so two removals never deadlock (AUTHZ-01).
  test('updateUser and removeMember read the memberships with for update, in members.id order', async () => {
    const queries: string[] = []
    const logged = drizzle({
      client: db.$client,
      schema,
      casing: 'snake_case',
      logger: { logQuery: (q) => queries.push(q) },
    })
    const owner = await create(grace, orgA, OWNER)
    const { id } = await create(ada, orgA)
    const lock = /from "members" where .* order by "members"\."id" asc for update/

    await updateUser(createUserStore(logged, createMembershipStore), {
      id,
      organizationId: orgA,
      ...asSelf(owner.id),
      patch: { name: 'Ada K.' },
    })
    expect(queries.filter((query) => lock.test(query))).toHaveLength(1)

    queries.length = 0
    expect(
      await removeMember(createUserStore(logged, createMembershipStore), {
        userId: id,
        organizationId: orgA,
        ...asSelf(owner.id),
      }),
    ).toBe('removed')
    expect(queries.filter((query) => lock.test(query))).toHaveLength(1)
  })
})
