import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { createTask, getTask, listTasks, type TasksGateway, taskResponse, updateTask } from '@tc96/tasks'
import { eq } from 'drizzle-orm'
import { withOrganization } from '../../src'
import { organizations, tasks } from '../../src/schemas'
import { APP_ROLE } from '../../src/schemas/tenancy'
import { createTaskStore } from '../../src/stores'
import { createTestDb } from '../../src/testing'

// The tasks store on an in-memory PostgreSQL (PGlite), as the application role, run through the real use-cases of
// @tc96/tasks (ADR-0011): the RLS policy of `tasks` applies, so the organization scope is tested twice, by the store's
// own filter and by the database. The store opens `withOrganization` itself.

let db: Awaited<ReturnType<typeof createTestDb>>
let store: TasksGateway
beforeAll(async () => {
  db = await createTestDb({ role: APP_ROLE })
  store = createTaskStore(db)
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
    expect(await createTask(store, { organizationId: orgA, task: { title: 'Write the spec' } })).toMatchObject({
      title: 'Write the spec',
      completed: false,
    })
  })
})

describe('listTasks', () => {
  test('lists only the tasks of the organization, oldest first, paginated', async () => {
    const [orgA, orgB] = await twoOrganizations()
    for (const title of ['First', 'Second', 'Third']) await createTask(store, { organizationId: orgA, task: { title } })
    await createTask(store, { organizationId: orgB, task: { title: 'Of B' } })

    const first = await listTasks(store, { organizationId: orgA, limit: 2, offset: 0 })
    expect(first.items.map((task) => task.title)).toEqual(['First', 'Second'])
    expect(first).toMatchObject({ total: 3, hasMore: true })
    expect((await listTasks(store, { organizationId: orgB, ...page })).items.map((task) => task.title)).toEqual([
      'Of B',
    ])
  })
})

describe('getTask', () => {
  test('reads a task of the organization, and is undefined for an unknown id or another organization', async () => {
    const [orgA, orgB] = await twoOrganizations()
    const task = await createTask(store, { organizationId: orgA, task: { title: 'Of A' } })
    expect(await getTask(store, { id: task.id, organizationId: orgA })).toMatchObject({ id: task.id, title: 'Of A' })
    expect(await getTask(store, { id: task.id + 1000, organizationId: orgA })).toBeUndefined()
    expect(await getTask(store, { id: task.id, organizationId: orgB })).toBeUndefined()
  })
})

describe('updateTask', () => {
  test('marks a task completed and changes its title', async () => {
    const [orgA] = await twoOrganizations()
    const task = await createTask(store, { organizationId: orgA, task: { title: 'Write the spec' } })
    expect(await updateTask(store, { id: task.id, organizationId: orgA, patch: { completed: true } })).toMatchObject({
      id: task.id,
      title: 'Write the spec',
      completed: true,
    })
    expect(
      await updateTask(store, { id: task.id, organizationId: orgA, patch: { title: 'Ship the spec' } }),
    ).toMatchObject({ title: 'Ship the spec', completed: true })
  })

  test('is undefined for an unknown id and for a task of another organization, which stays as it was', async () => {
    const [orgA, orgB] = await twoOrganizations()
    const task = await createTask(store, { organizationId: orgA, task: { title: 'Of A' } })
    expect(
      await updateTask(store, { id: task.id + 1000, organizationId: orgA, patch: { completed: true } }),
    ).toBeUndefined()
    expect(await updateTask(store, { id: task.id, organizationId: orgB, patch: { completed: true } })).toBeUndefined()
    const [stillOpen] = (await listTasks(store, { organizationId: orgA, ...page })).items
    expect(stillOpen).toMatchObject({ id: task.id, completed: false })
  })
})

describe('the RLS policy, under the store', () => {
  test('the database refuses a task written for another organization than the scope', async () => {
    const [orgA, orgB] = await twoOrganizations()
    const write = withOrganization(db, orgA, (tx) =>
      tx.insert(tasks).values({ title: 'Sneaked in', organizationId: orgB }),
    )
    await expect(write).rejects.toThrow()
  })

  test('outside withOrganization the database shows no task, even with the right filter', async () => {
    const [orgA] = await twoOrganizations()
    await createTask(store, { organizationId: orgA, task: { title: 'Hidden' } })
    expect(await db.select().from(tasks).where(eq(tasks.organizationId, orgA))).toEqual([])
  })
})

describe('what the store answers', () => {
  test('every function that returns a task returns only the public fields of taskResponse', async () => {
    const fields = Object.keys(taskResponse.shape).sort()
    const [organizationId] = await twoOrganizations()
    const created = await createTask(store, { organizationId, task: { title: 'Write the spec' } })
    const answers = {
      createTask: created,
      getTask: await getTask(store, { id: created.id, organizationId }),
      listTasks: (await listTasks(store, { organizationId, limit: 1, offset: 0 })).items[0],
      updateTask: await updateTask(store, { id: created.id, organizationId, patch: { completed: true } }),
    }
    for (const [name, task] of Object.entries(answers)) {
      expect(Object.keys(task ?? {}).sort(), name).toEqual(fields)
    }
  })
})
