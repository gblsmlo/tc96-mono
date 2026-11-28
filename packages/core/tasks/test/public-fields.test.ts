import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { withOrganization } from '@tc96/database'
import { organizations } from '@tc96/database/schemas'
import { APP_ROLE } from '@tc96/database/tenancy'
import { createTestDb } from '@tc96/database/testing'
import { createTask, listTasks, taskPage, taskResponse, updateTask } from '../src'

// What leaves the package is decided by taskResponse, never by the row (DRZ-ZOD-03, OWASP API3:2023). The first test
// pins the list: adding a column fails it until someone decides whether the column is public (add it below) or
// hidden (`.omit()` it in taskResponse, as organizationId).

let db: Awaited<ReturnType<typeof createTestDb>>
beforeAll(async () => {
  db = await createTestDb({ role: APP_ROLE })
})
afterAll(() => db.$client.close())

const fields = Object.keys(taskResponse.shape).sort()

describe('what a task shows', () => {
  test('taskResponse lists exactly the columns decided to be public, without the organization', () => {
    expect(fields).toEqual(['completed', 'createdAt', 'id', 'title', 'updatedAt'])
  })

  test('every function that returns a task returns only the public fields', async () => {
    const [organization] = await db.insert(organizations).values({ name: 'A', slug: 'a' }).returning()
    const organizationId = organization?.id ?? 0
    const answers = await withOrganization(db, organizationId, async (tx) => {
      const created = await createTask(tx, { organizationId, task: { title: 'Write the spec' } })
      return {
        createTask: created,
        listTasks: (await listTasks(tx, { organizationId, limit: 1, offset: 0 })).items[0],
        updateTask: await updateTask(tx, { id: created.id, organizationId, patch: { completed: true } }),
      }
    })
    for (const [name, task] of Object.entries(answers)) {
      expect(Object.keys(task ?? {}).sort(), name).toEqual(fields)
    }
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
