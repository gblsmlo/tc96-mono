import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { organizations } from '@tc96/database/schemas'
import { createUser, getSessionUser, getUserById, listUsers, updateUser, userPage, userResponse } from '../src'
import { createTestDb } from '@tc96/database/testing'

// What leaves the package is decided by userResponse, never by the row (DRZ-ZOD-03, OWASP
// API3:2023). userResponse is the whole row today, so a new column would leave by default: the
// first test pins the list, and adding a column fails it until someone decides whether the column
// is public (add it below) or hidden (`.omit()` it in userResponse).

let db: Awaited<ReturnType<typeof createTestDb>>
beforeAll(async () => {
  db = await createTestDb()
})
afterAll(() => db.$client.close())

const fields = Object.keys(userResponse.shape).sort()

describe('what a user shows', () => {
  test('userResponse lists exactly the columns decided to be public', () => {
    expect(fields).toEqual(['createdAt', 'email', 'emailVerified', 'id', 'image', 'name', 'updatedAt'])
  })

  test('every function that returns a user returns only the public fields', async () => {
    const [organization] = await db.insert(organizations).values({ name: 'A', slug: 'a' }).returning()
    const organizationId = organization?.id ?? 0
    const created = await db.transaction((tx) =>
      createUser(tx, { user: { name: 'Ada Lovelace', email: 'ada@example.com' }, organizationId, role: 'member' }),
    )
    if (!created) throw new Error('setup: create')
    const answers = {
      createUser: created,
      getUserById: await getUserById(db, { id: created.id, organizationId }),
      getSessionUser: await getSessionUser(db, created.id),
      listUsers: (await listUsers(db, { organizationId, limit: 1, offset: 0 })).items[0],
      updateUser: await updateUser(db, {
        id: created.id,
        organizationId,
        actorId: created.id,
        ownerRole: 'owner',
        patch: { name: 'Ada King' },
      }),
    }
    for (const [name, user] of Object.entries(answers)) {
      expect(Object.keys(user ?? {}).sort(), name).toEqual(fields)
    }
  })

  test('the response schema drops a field it does not list', () => {
    const row = {
      id: 1,
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      emailVerified: false,
      image: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      passwordHash: 'secret',
    }
    expect(Object.keys(userResponse.parse(row)).sort()).toEqual(fields)
    const page = userPage.parse({ items: [row], total: 1, hasMore: false })
    expect(page.items[0]).not.toHaveProperty('passwordHash')
  })
})
