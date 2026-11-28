import { describe, expect, test } from 'bun:test'
import { taskPage, taskResponse } from '../src'

// What leaves the package is decided by taskResponse, never by the row (DRZ-ZOD-03, OWASP API3:2023). The first test
// pins the list: a field joins it on purpose. That every store answer carries exactly these keys is proved against
// the database, in packages/infra/database/test/stores/tasks.test.ts; that the table still holds them, in its
// test/contracts.test.ts.

const fields = Object.keys(taskResponse.shape).sort()

describe('what a task shows', () => {
  test('taskResponse lists exactly the columns decided to be public, without the organization', () => {
    expect(fields).toEqual(['completed', 'createdAt', 'id', 'title', 'updatedAt'])
  })

  test('the response schema drops a field it does not list', () => {
    const row = {
      id: 1,
      title: 'Write the spec',
      completed: false,
      createdAt: new Date(),
      updatedAt: new Date(),
      organizationId: 7,
    }
    expect(Object.keys(taskResponse.parse(row)).sort()).toEqual(fields)
    const page = taskPage.parse({ items: [row], total: 1, hasMore: false })
    expect(page.items[0]).not.toHaveProperty('organizationId')
  })
})
