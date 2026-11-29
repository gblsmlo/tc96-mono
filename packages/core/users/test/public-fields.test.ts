import { describe, expect, test } from 'bun:test'
import { userPage, userResponse } from '../src'

// What leaves the package is decided by userResponse, never by the row (DRZ-ZOD-03, OWASP API3:2023). The first test
// pins the list: a field joins it on purpose. That every store answer carries exactly these keys is proved against
// the database, in packages/infra/database/test/stores/users.test.ts; that the table still holds them, in its
// test/contracts.test.ts.

const fields = Object.keys(userResponse.shape).sort()

describe('what a user shows', () => {
  test('userResponse lists exactly the columns decided to be public', () => {
    expect(fields).toEqual(['createdAt', 'email', 'emailVerified', 'id', 'image', 'name', 'updatedAt'])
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
