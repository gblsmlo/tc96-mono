import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'bun:test'
import { users } from '@tc96/database/schemas'
import { createTestDb } from '@tc96/database/testing'
import { eq, sql } from 'drizzle-orm'
import { deleteUser, getUserById, listUsers, updateUser } from '../src'

// The repository on an in-memory PostgreSQL (PGlite): the SQL itself, so the unique email is
// tested as the database enforces it, not as a copy of it.

let db: Awaited<ReturnType<typeof createTestDb>>
beforeAll(async () => {
  db = await createTestDb()
})
beforeEach(async () => {
  await db.execute(sql`truncate table users restart identity cascade`)
})
afterAll(() => db.$client.close())

const ada = { name: 'Ada Lovelace', email: 'ada@example.com' }
const grace = { name: 'Grace Hopper', email: 'grace@example.com' }

// Better Auth creates users in the app; here a row is a fixture, written straight to the table.
const create = async (input: { name: string; email: string; emailVerified?: boolean } = ada) => {
  const [user] = await db.insert(users).values(input).returning()
  if (!user) throw new Error(`setup: create ${input.email}`)
  return user
}

describe('users repository', () => {
  test('listUsers pages in id order, counts every user and says whether more follow', async () => {
    for (const n of [1, 2, 3]) await create({ name: `User ${n}`, email: `u${n}@example.com` })
    const first = await listUsers(db, { limit: 2, offset: 0 })
    expect(first.items.map((u) => u.name)).toEqual(['User 1', 'User 2'])
    expect(first).toMatchObject({ total: 3, hasMore: true })
    const last = await listUsers(db, { limit: 2, offset: 2 })
    expect(last.items.map((u) => u.name)).toEqual(['User 3'])
    expect(last.hasMore).toBe(false)
  })

  test('getUserById returns the user, or undefined', async () => {
    const { id } = await create()
    expect(await getUserById(db, id)).toMatchObject(ada)
    expect(await getUserById(db, 999)).toBeUndefined()
  })

  test('updateUser changes only the fields given and moves updatedAt', async () => {
    const created = await create()
    await Bun.sleep(5)
    const updated = await updateUser(db, { id: created.id, patch: { name: 'Ada King' } })
    expect(updated).toMatchObject({ name: 'Ada King', email: ada.email })
    if (typeof updated !== 'object') throw new Error('expected a user')
    expect(updated.updatedAt.getTime()).toBeGreaterThan(created.updatedAt.getTime())
  })

  test("updateUser returns 'email-taken' for another user's email, and keeps your own", async () => {
    await create()
    const { id } = await create(grace)
    expect(await updateUser(db, { id, patch: { email: ada.email } })).toBe('email-taken')
    expect(await updateUser(db, { id, patch: { email: grace.email } })).toMatchObject(grace)
  })

  test('updateUser unverifies a new email, and keeps a verified one that does not change', async () => {
    const { id } = await create({ ...ada, emailVerified: true })
    const verified = async () => (await db.select().from(users).where(eq(users.id, id)))[0]?.emailVerified
    await updateUser(db, { id, patch: { email: ada.email, name: 'Ada King' } })
    expect(await verified()).toBe(true)
    await updateUser(db, { id, patch: { email: 'ada.king@example.com' } })
    expect(await verified()).toBe(false)
  })

  test('updateUser returns undefined for an unknown id', async () => {
    expect(await updateUser(db, { id: 999, patch: { name: 'Nobody' } })).toBeUndefined()
  })

  test('deleteUser is true once, then false', async () => {
    const { id } = await create()
    expect(await deleteUser(db, id)).toBe(true)
    expect(await deleteUser(db, id)).toBe(false)
    expect(await getUserById(db, id)).toBeUndefined()
  })
})
