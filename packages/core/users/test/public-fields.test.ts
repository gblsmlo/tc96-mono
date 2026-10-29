import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { createUser, getUserById, listUsers, publicUserFields, updateUser, userPage, userResponse } from '../src'
import { createTestDb } from './db'

// What leaves the package is the allow-list in the contract, never the row (DRZ-ZOD-03, OWASP
// API3:2023). Today the table holds exactly those columns, so the first test is the tripwire for
// the day a column is added: it fails for any function that went back to select() or returning().

let db: Awaited<ReturnType<typeof createTestDb>>
beforeAll(async () => {
  db = await createTestDb()
})
afterAll(() => db.$client.close())

const fields = Object.keys(publicUserFields).sort()

describe('what a user shows', () => {
  test('every function that returns a user returns only the public fields', async () => {
    const created = await createUser(db, { name: 'Ada Lovelace', email: 'ada@example.com' })
    if (!created) throw new Error('setup: create')
    const answers = {
      createUser: created,
      getUserById: await getUserById(db, created.id),
      listUsers: (await listUsers(db, { limit: 1, offset: 0 })).items[0],
      updateUser: await updateUser(db, { id: created.id, patch: { name: 'Ada King' } }),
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
      createdAt: new Date(),
      updatedAt: new Date(),
      passwordHash: 'secret',
    }
    expect(Object.keys(userResponse.parse(row)).sort()).toEqual(fields)
    const page = userPage.parse({ items: [row], total: 1, hasMore: false })
    expect(page.items[0]).not.toHaveProperty('passwordHash')
  })
})
