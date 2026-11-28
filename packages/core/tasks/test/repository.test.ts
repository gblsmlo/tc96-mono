import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { withOrganization } from '@tc96/database'
import { organizations } from '@tc96/database/schemas'
import { APP_ROLE } from '@tc96/database/tenancy'
import { createTestDb } from '@tc96/database/testing'
import { createTask, listTasks, updateTask } from '../src'

// The repository on an in-memory PostgreSQL (PGlite), as the application role: the RLS policy of `tasks` applies, so
// the organization scope is tested twice, by the repository's own filter and by the database. Every call runs inside
// `withOrganization`, as the api runs it.

let db: Awaited<ReturnType<typeof createTestDb>>
beforeAll(async () => {
  db = await createTestDb({ role: APP_ROLE })
})
afterAll(() => db.$client.close())

let slug = 0
/** Two fresh organizations, so each test starts with no task and owes nothing to another. */
async function twoOrganizations() {
  const rows = await db
    .insert(organizations)
    .values([
      { name: 'A', slug: `a-${++slug}` },
      { name: 'B', slug: `b-${++slug}` },
    ])
    .returning({ id: organizations.id })
  return [rows[0]?.id ?? 0, rows[1]?.id ?? 0] as const
}

const page = { limit: 20, offset: 0 }

describe('createTask', () => {
  test('creates a task of the organization, not completed', async () => {
    const [orgA] = await twoOrganizations()
    const task = await withOrganization(db, orgA, (tx) =>
      createTask(tx, { organizationId: orgA, task: { title: 'Write the spec' } }),
    )
    expect(task).toMatchObject({ title: 'Write the spec', completed: false })
  })

  test('the database refuses a task written for another organization than the scope', async () => {
    const [orgA, orgB] = await twoOrganizations()
    const write = withOrganization(db, orgA, (tx) =>
      createTask(tx, { organizationId: orgB, task: { title: 'Sneaked in' } }),
    )
    await expect(write).rejects.toThrow()
  })
})

describe('listTasks', () => {
  test('lists only the tasks of the organization, oldest first, paginated', async () => {
    const [orgA, orgB] = await twoOrganizations()
    for (const title of ['First', 'Second', 'Third'])
      await withOrganization(db, orgA, (tx) => createTask(tx, { organizationId: orgA, task: { title } }))
    await withOrganization(db, orgB, (tx) => createTask(tx, { organizationId: orgB, task: { title: 'Of B' } }))

    const first = await withOrganization(db, orgA, (tx) => listTasks(tx, { organizationId: orgA, limit: 2, offset: 0 }))
    expect(first.items.map((task) => task.title)).toEqual(['First', 'Second'])
    expect(first).toMatchObject({ total: 3, hasMore: true })

    const ofB = await withOrganization(db, orgB, (tx) => listTasks(tx, { organizationId: orgB, ...page }))
    expect(ofB.items.map((task) => task.title)).toEqual(['Of B'])
  })

  test('outside withOrganization the database shows no task, even with the right filter', async () => {
    const [orgA] = await twoOrganizations()
    await withOrganization(db, orgA, (tx) => createTask(tx, { organizationId: orgA, task: { title: 'Hidden' } }))
    expect(await listTasks(db, { organizationId: orgA, ...page })).toEqual({ items: [], total: 0, hasMore: false })
  })
})

describe('updateTask', () => {
  test('marks a task completed and changes its title', async () => {
    const [orgA] = await twoOrganizations()
    const task = await withOrganization(db, orgA, (tx) =>
      createTask(tx, { organizationId: orgA, task: { title: 'Write the spec' } }),
    )
    const done = await withOrganization(db, orgA, (tx) =>
      updateTask(tx, { id: task.id, organizationId: orgA, patch: { completed: true } }),
    )
    expect(done).toMatchObject({ id: task.id, title: 'Write the spec', completed: true })
    const renamed = await withOrganization(db, orgA, (tx) =>
      updateTask(tx, { id: task.id, organizationId: orgA, patch: { title: 'Ship the spec' } }),
    )
    expect(renamed).toMatchObject({ title: 'Ship the spec', completed: true })
  })

  test('is undefined for an unknown id and for a task of another organization, which stays as it was', async () => {
    const [orgA, orgB] = await twoOrganizations()
    const task = await withOrganization(db, orgA, (tx) =>
      createTask(tx, { organizationId: orgA, task: { title: 'Of A' } }),
    )
    expect(
      await withOrganization(db, orgA, (tx) =>
        updateTask(tx, { id: task.id + 1000, organizationId: orgA, patch: { completed: true } }),
      ),
    ).toBeUndefined()
    expect(
      await withOrganization(db, orgB, (tx) =>
        updateTask(tx, { id: task.id, organizationId: orgB, patch: { completed: true } }),
      ),
    ).toBeUndefined()
    const [stillOpen] = (await withOrganization(db, orgA, (tx) => listTasks(tx, { organizationId: orgA, ...page })))
      .items
    expect(stillOpen).toMatchObject({ id: task.id, completed: false })
  })
})
