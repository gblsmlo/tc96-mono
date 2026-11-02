import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'bun:test'
import { createHash } from 'node:crypto'
import { listActivity } from '@tc96/activity'
import { recordTags, records, tags, tasks } from '@tc96/database/schemas'
import { seedTasks, seedTaskValues, seedWorkspace } from '@tc96/database/seeds'
import { createTestDb, seedWorkspaces, type WorkspaceFixture } from '@tc96/database/testing'
import { eq, sql } from 'drizzle-orm'
import {
  archiveTask,
  canChangeTask,
  createTask,
  createTaskBody,
  getTask,
  listTasks,
  listTasksQuery,
  taskAdapter,
  taskResponse,
  unarchiveTask,
  updateTask,
} from '../src'

// The tasks repository on PGlite: the SQL itself, with a creator, an assignee and a bystander per workspace.

// Better Auth's scrypt costs seconds per call under load; the seed test checks the rows, not the hash.
const fastHash = async (password: string) => `fast$${createHash('sha256').update(password).digest('hex')}`

let db: Awaited<ReturnType<typeof createTestDb>>
let a: WorkspaceFixture
let b: WorkspaceFixture
beforeAll(async () => {
  db = await createTestDb()
})
beforeEach(async () => {
  await db.execute(sql`truncate table users, organizations restart identity cascade`)
  ;({ a, b } = await seedWorkspaces(db))
})
afterAll(() => db.$client.close())

const scope = (w: WorkspaceFixture, userId: number) => ({ organizationId: w.organizationId, userId })
const creator = () => scope(a, a.ownerId)
const assignee = () => scope(a, a.adminId)
const bystander = () => scope(a, a.memberId)
const body = (input: Record<string, unknown> = {}) => createTaskBody.parse({ title: 'Tarefa', ...input })
const query = (input: Record<string, unknown> = {}) => listTasksQuery.parse(input)
const made = async (input: Record<string, unknown> = {}, who = creator()) => {
  const result = await createTask(db, who, body(input))
  if (typeof result === 'string') throw new Error(`setup: ${result}`)
  return result
}
const rowOf = async (id: number) => {
  const [row] = await db.select().from(tasks).where(eq(tasks.id, id))
  if (!row) throw new Error('setup: row')
  return row
}
const idsOf = async (who: ReturnType<typeof scope>, input: Record<string, unknown> = {}) =>
  (await listTasks(db, who, query(input))).items.map((item) => item.id)

describe('createTask', () => {
  test('C39: every field set reads back equal, and a recurrence adds no other task row', async () => {
    const input = {
      title: 'Reunião com o cliente',
      body: [{ type: 'p', children: [{ text: 'Pauta' }] }],
      status: 'in_progress',
      priority: 'high',
      taskType: 'meeting',
      assigneeUserId: a.adminId,
      startAt: '2026-11-02T10:00:00.000Z',
      endAt: '2026-11-02T11:00:00.000Z',
      isAllDay: false,
      recurrenceFrequency: 'weekly',
      recurrenceInterval: 2,
      recurrenceUntil: '2026-12-31T00:00:00.000Z',
      reminderOffsetsMinutes: [60, 15],
      dueAt: '2026-11-03T10:00:00.000Z',
      visibility: 'restricted',
    }
    const created = await made(input)
    expect(await getTask(db, creator(), created.id)).toEqual(created)
    expect(created).toMatchObject({
      ...input,
      startAt: new Date(input.startAt),
      endAt: new Date(input.endAt),
      recurrenceUntil: new Date(input.recurrenceUntil),
      dueAt: new Date(input.dueAt),
      createdByUserId: a.ownerId,
    })
    expect(created).not.toHaveProperty('organizationId')
    expect(await db.$count(tasks)).toBe(1)
  })

  test('creating a completed task stamps completedAt', async () => {
    expect((await made({ status: 'completed' })).completedAt).toBeInstanceOf(Date)
  })
})

describe('assignee', () => {
  test('C40: archived, of another workspace or nonexistent is unknown-assignee and the assignee is kept', async () => {
    const task = await made({ assigneeUserId: a.adminId })
    for (const userId of [a.archivedId, b.memberId, 999_999]) {
      expect(await updateTask(db, creator(), task.id, { assigneeUserId: userId })).toBe('unknown-assignee')
      expect(await createTask(db, creator(), body({ assigneeUserId: userId }))).toBe('unknown-assignee')
    }
    expect((await rowOf(task.id)).assigneeUserId).toBe(a.adminId)
    expect(await db.$count(tasks)).toBe(1)
    const saved = await updateTask(db, creator(), task.id, { assigneeUserId: a.memberId })
    expect(saved).toMatchObject({ assigneeUserId: a.memberId })
  })

  test('null clears the assignee', async () => {
    const task = await made({ assigneeUserId: a.adminId })
    expect(await updateTask(db, creator(), task.id, { assigneeUserId: null })).toMatchObject({ assigneeUserId: null })
  })
})

describe('visibility', () => {
  test('C41: a workspace task is read by every active member, a restricted one by creator and assignee only', async () => {
    const open = await made({ title: 'Aberta' })
    const closed = await made({ title: 'Reservada', visibility: 'restricted', assigneeUserId: a.adminId })
    for (const who of [creator(), assignee(), bystander()]) {
      expect(await getTask(db, who, open.id)).toMatchObject({ id: open.id })
      expect(await idsOf(who)).toContain(open.id)
    }
    for (const who of [creator(), assignee()]) {
      expect(await getTask(db, who, closed.id)).toMatchObject({ id: closed.id })
      expect(await idsOf(who)).toContain(closed.id)
    }
    expect(await getTask(db, bystander(), closed.id)).toBe('not-found')
    expect(await idsOf(bystander())).not.toContain(closed.id)
    expect((await listTasks(db, bystander(), query())).total).toBe(1)
    expect(await updateTask(db, bystander(), closed.id, { title: 'x' })).toBe('not-found')
    expect(await taskAdapter.readable(db, bystander(), [open.id, closed.id])).toEqual(new Set([open.id]))
  })
})

describe('writers', () => {
  test('C42: the assignee archiving, unarchiving, changing visibility or assignee is creator-only', async () => {
    const task = await made({ assigneeUserId: a.adminId })
    expect(await archiveTask(db, assignee(), task.id)).toBe('creator-only')
    expect(await updateTask(db, assignee(), task.id, { visibility: 'restricted' })).toBe('creator-only')
    expect(await updateTask(db, assignee(), task.id, { assigneeUserId: a.memberId })).toBe('creator-only')
    expect(await updateTask(db, assignee(), task.id, { assigneeUserId: null })).toBe('creator-only')
    await archiveTask(db, creator(), task.id)
    expect(await unarchiveTask(db, assignee(), task.id)).toBe('creator-only')
    expect(await rowOf(task.id)).toMatchObject({
      assigneeUserId: a.adminId,
      visibility: 'workspace',
      archivedAt: expect.any(Date),
    })
  })

  test('the assignee changes the other fields', async () => {
    const task = await made({ assigneeUserId: a.adminId })
    expect(await updateTask(db, assignee(), task.id, { title: 'Novo' })).toMatchObject({ title: 'Novo' })
    expect(await canChangeTask(db, creator(), task.id)).toBe('yes')
    expect(await canChangeTask(db, assignee(), task.id)).toBe('yes')
    expect(await canChangeTask(db, bystander(), task.id)).toBe('forbidden')
    expect(await canChangeTask(db, scope(b, b.ownerId), task.id)).toBe('not-found')
  })

  test('C175: a member who is neither updating or archiving a workspace task is forbidden, the task unchanged', async () => {
    const task = await made({ assigneeUserId: a.adminId })
    const before = await rowOf(task.id)
    expect(await updateTask(db, bystander(), task.id, { title: 'x' })).toBe('forbidden')
    expect(await archiveTask(db, bystander(), task.id)).toBe('forbidden')
    expect(await rowOf(task.id)).toEqual(before)
  })

  test('C176: status moves for creator and assignee, completedAt follows, another member is forbidden', async () => {
    const task = await made({ assigneeUserId: a.adminId })
    for (const who of [creator(), assignee()]) {
      expect(await updateTask(db, who, task.id, { status: 'in_progress' })).toMatchObject({
        status: 'in_progress',
        completedAt: null,
      })
      const done = await updateTask(db, who, task.id, { status: 'completed' })
      expect(done).toMatchObject({ status: 'completed', completedAt: expect.any(Date) })
      expect(await updateTask(db, who, task.id, { status: 'pending' })).toMatchObject({
        status: 'pending',
        completedAt: null,
      })
      expect(await updateTask(db, who, task.id, { status: 'canceled' })).toMatchObject({ status: 'canceled' })
    }
    expect(await updateTask(db, bystander(), task.id, { status: 'completed' })).toBe('forbidden')
    expect((await rowOf(task.id)).status).toBe('canceled')
  })

  test('completing a completed task keeps its completedAt', async () => {
    const task = await made({ status: 'completed' })
    const again = await updateTask(db, creator(), task.id, { status: 'completed', title: 'Outra' })
    expect(again).toMatchObject({ completedAt: task.completedAt })
  })

  test('C177: the assignee sets a priority and null clears it, another member is forbidden', async () => {
    const task = await made({ assigneeUserId: a.adminId })
    expect(await updateTask(db, assignee(), task.id, { priority: 'high' })).toMatchObject({ priority: 'high' })
    expect(await updateTask(db, bystander(), task.id, { priority: 'low' })).toBe('forbidden')
    expect(await updateTask(db, assignee(), task.id, { priority: null })).toMatchObject({ priority: null })
  })
})

describe('archive', () => {
  test('C43: the default list leaves out an archived task, only and all include it, unarchive returns it', async () => {
    const kept = await made({ title: 'Mantida' })
    const old = await made({ title: 'Antiga' })
    expect(await archiveTask(db, creator(), old.id)).toMatchObject({ archivedAt: expect.any(Date) })
    expect(await idsOf(creator())).toEqual([kept.id])
    expect(await idsOf(creator(), { archived: 'only' })).toEqual([old.id])
    expect(new Set(await idsOf(creator(), { archived: 'all' }))).toEqual(new Set([kept.id, old.id]))
    expect(await getTask(db, creator(), old.id)).toMatchObject({ id: old.id })
    await unarchiveTask(db, creator(), old.id)
    expect(new Set(await idsOf(creator()))).toEqual(new Set([kept.id, old.id]))
  })
})

describe('workspace scope', () => {
  test("C44: A's scope never reaches B's task: get, update and archive are not-found, B unchanged", async () => {
    const theirs = await made({ title: 'De B' }, scope(b, b.ownerId))
    const before = await rowOf(theirs.id)
    expect(await getTask(db, creator(), theirs.id)).toBe('not-found')
    expect(await updateTask(db, creator(), theirs.id, { title: 'x' })).toBe('not-found')
    expect(await archiveTask(db, creator(), theirs.id)).toBe('not-found')
    expect(await unarchiveTask(db, creator(), theirs.id)).toBe('not-found')
    expect(await rowOf(theirs.id)).toEqual(before)
    await made({ title: 'De A' })
    const list = await listTasks(db, creator(), query())
    expect(list.items.map((item) => item.title)).toEqual(['De A'])
    expect(list.total).toBe(1)
  })
})

describe('activity', () => {
  test('C45: changing the title and the deadline records one event with exactly those two fields', async () => {
    const task = await made({ dueAt: '2026-11-03T10:00:00.000Z' })
    const due = new Date('2026-11-09T10:00:00.000Z')
    await updateTask(db, creator(), task.id, { title: 'Novo título', dueAt: due })
    await updateTask(db, creator(), task.id, { title: 'Novo título' })
    const events = await listActivity(db, creator(), { type: 'task', id: task.id }, taskAdapter_(creator()))
    if (events === 'not-found') throw new Error('setup: trail')
    expect(events.map((event) => event.action)).toEqual(['updated', 'created'])
    expect(events[0]?.changes.map((change) => change.field).sort()).toEqual(['dueAt', 'title'])
    expect(events[0]?.changes.find((change) => change.field === 'title')).toMatchObject({
      from: 'Tarefa',
      to: 'Novo título',
    })
    expect(events[1]?.changes.map((change) => change.field).sort()).toEqual(['dueAt', 'title'])
  })

  test('archive and unarchive record their own events', async () => {
    const task = await made()
    await archiveTask(db, creator(), task.id)
    await archiveTask(db, creator(), task.id)
    await unarchiveTask(db, creator(), task.id)
    const events = await listActivity(db, creator(), { type: 'task', id: task.id }, taskAdapter_(creator()))
    expect(events === 'not-found' ? [] : events.map((event) => event.action)).toEqual([
      'unarchived',
      'archived',
      'created',
    ])
  })
})

// `readable` for one caller, as the api's composition root builds it.
const taskAdapter_ = (who: ReturnType<typeof scope>) => ({
  readable: (ids: number[]) => taskAdapter.readable(db, who, ids),
})

describe('list filters', () => {
  test('C46: a tag returns only the tasks carrying it, and a tag of B returns none', async () => {
    const tagged = await made({ title: 'Com etiqueta' })
    await made({ title: 'Sem etiqueta' })
    const addTag = async (w: WorkspaceFixture, name: string, recordId?: number) => {
      const [tag] = await db
        .insert(tags)
        .values({ organizationId: w.organizationId, name, normalizedName: name, color: 'blue' })
        .returning({ id: tags.id })
      if (!tag) throw new Error('setup: tag')
      if (recordId) await db.insert(recordTags).values({ organizationId: w.organizationId, recordId, tagId: tag.id })
      return tag.id
    }
    const mine = await addTag(a, 'urgente', tagged.id)
    const theirs = await addTag(b, 'urgente')
    expect(await idsOf(creator(), { tag: mine })).toEqual([tagged.id])
    expect(await idsOf(creator(), { tag: theirs })).toEqual([])
  })

  test('status, search, sort and paging', async () => {
    const one = await made({ title: 'Alfa 100%', dueAt: '2026-11-05T00:00:00.000Z' })
    const two = await made({ title: 'Beta', status: 'completed', dueAt: '2026-11-04T00:00:00.000Z' })
    const three = await made({ title: 'Gama' })
    expect(await idsOf(creator(), { status: 'completed' })).toEqual([two.id])
    expect(await idsOf(creator(), { q: '100%' })).toEqual([one.id])
    expect(await idsOf(creator(), { q: 'alfa' })).toEqual([one.id])
    expect(await idsOf(creator(), { sort: 'dueAt' })).toEqual([two.id, one.id, three.id])
    expect(await idsOf(creator(), { sort: 'title', limit: 1, offset: 1 })).toEqual([two.id])
    expect((await listTasks(db, creator(), query({ limit: 1 }))).total).toBe(3)
  })
})

describe('registry and adapter', () => {
  test('a task is a record, recurrence stores no occurrence, and the adapter answers titles in the workspace', async () => {
    const task = await made({ dueAt: '2026-11-05T00:00:00.000Z', recurrenceFrequency: 'daily', recurrenceInterval: 1 })
    expect(await db.$count(records, eq(records.type, 'task'))).toBe(1)
    expect(await db.$count(tasks)).toBe(1)
    expect(await taskAdapter.titles(db, creator(), [task.id])).toEqual(new Map([[task.id, 'Tarefa']]))
    expect(await taskAdapter.titles(db, scope(b, b.ownerId), [task.id])).toEqual(new Map())
    expect(await taskAdapter.titles(db, creator(), [])).toEqual(new Map())
  })

  test('a PATCH of equal values writes no event', async () => {
    const task = await made()
    await updateTask(db, creator(), task.id, { title: 'Tarefa' })
    const events = await listActivity(db, creator(), { type: 'task', id: task.id }, taskAdapter_(creator()))
    expect(events === 'not-found' ? [] : events).toHaveLength(1)
  })
})

describe('what a caller cannot read or set', () => {
  test('titles of a restricted task are not given to a bystander', async () => {
    const open = await made({ title: 'Aberta' })
    const closed = await made({ title: 'Reservada', visibility: 'restricted', assigneeUserId: a.adminId })
    expect(await taskAdapter.titles(db, bystander(), [closed.id])).toEqual(new Map())
    expect(await taskAdapter.titles(db, bystander(), [open.id, closed.id])).toEqual(new Map([[open.id, 'Aberta']]))
    expect(await taskAdapter.titles(db, assignee(), [closed.id])).toEqual(new Map([[closed.id, 'Reservada']]))
  })

  test('createTask ignores keys outside the contract, on an object that skipped it', async () => {
    const raw = {
      title: 'Crua',
      archivedAt: new Date(),
      createdByUserId: a.memberId,
      createdAt: new Date('2000-01-01'),
      updatedAt: new Date('2000-01-01'),
      completedAt: new Date(),
      organizationId: b.organizationId,
    }
    const created = await createTask(db, creator(), raw as never)
    if (typeof created === 'string') throw new Error('setup')
    expect(created).toMatchObject({ createdByUserId: a.ownerId, archivedAt: null, completedAt: null })
    expect(created.createdAt.getFullYear()).toBeGreaterThan(2000)
    expect((await rowOf(created.id)).organizationId).toBe(a.organizationId)
  })

  test('updateTask ignores keys outside the contract, and a patch of only those changes nothing', async () => {
    const task = await made()
    const before = await rowOf(task.id)
    const raw = {
      archivedAt: new Date(),
      createdByUserId: a.memberId,
      createdAt: new Date('2000-01-01'),
      updatedAt: new Date('2000-01-01'),
      organizationId: b.organizationId,
    }
    expect(await updateTask(db, creator(), task.id, raw as never)).toMatchObject({ id: task.id, archivedAt: null })
    expect(await rowOf(task.id)).toEqual(before)
    await updateTask(db, creator(), task.id, { ...raw, title: 'Nova' } as never)
    expect(await rowOf(task.id)).toMatchObject({
      title: 'Nova',
      archivedAt: null,
      createdByUserId: a.ownerId,
      organizationId: a.organizationId,
      createdAt: before.createdAt,
    })
  })

  test('an unknown sort falls back to the default', async () => {
    const task = await made()
    const result = await listTasks(db, creator(), { ...query(), sort: 'constructor' } as never)
    expect(result.items.map((item) => item.id)).toEqual([task.id])
  })
})

describe('the tasks seed', () => {
  test('C47: passes the tasks contract and covers each status, type and priority', async () => {
    const workspace = await seedWorkspace(db, { hashPassword: fastHash })
    const now = new Date()
    for (const { creator: _c, assignee: _a, completedAt: _d, archivedAt: _r, ...input } of seedTaskValues(now)) {
      expect(createTaskBody.safeParse(input).success, String(input.title)).toBe(true)
    }
    const ids = await seedTasks(db, workspace, now)
    const rows = await db.select().from(tasks)
    expect(rows).toHaveLength(ids.length)
    for (const row of rows) {
      const { organizationId: _o, ...response } = row
      expect(taskResponse.safeParse(response).success, row.title).toBe(true)
    }
    expect(new Set(rows.map((row) => row.status))).toEqual(new Set(['pending', 'in_progress', 'completed', 'canceled']))
    expect(new Set(rows.map((row) => row.taskType)).size).toBe(6)
    expect(new Set(rows.map((row) => row.priority).filter(Boolean))).toEqual(
      new Set(['low', 'medium', 'high', 'urgent']),
    )
    expect(rows.some((row) => row.visibility === 'restricted')).toBe(true)
    expect(rows.some((row) => row.archivedAt !== null)).toBe(true)
    expect(
      rows.some((row) => row.dueAt && row.dueAt < now && row.status !== 'completed' && row.status !== 'canceled'),
    ).toBe(true)
    const owner = { organizationId: workspace.organizationId, userId: workspace.ownerId }
    // The owner reads every task but the restricted one that an admin made for a member.
    expect((await listTasks(db, owner, query({ archived: 'all', limit: 100 }))).total).toBe(ids.length - 1)
  })
})
