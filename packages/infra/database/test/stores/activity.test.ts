import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import {
  type ActivityGateway,
  type ActorNames,
  activityEventResponse,
  listActivity,
  recordActivities,
  recordActivity,
} from '@tc96/activity'
import { eq, sql } from 'drizzle-orm'
import { withOrganization } from '../../src'
import { activityEvents, organizations, users } from '../../src/schemas'
import { APP_ROLE } from '../../src/schemas/tenancy'
import { createActivityStore, createMembershipStore, createUserStore } from '../../src/stores'
import { createTestDb } from '../../src/testing'

// The activity store on an in-memory PostgreSQL (PGlite), run through the real use-cases of @tc96/activity
//. The store takes the caller's handle: a transaction rolls the event back with the write it describes.

async function createUser(db: Awaited<ReturnType<typeof createTestDb>>, email = 'ada@example.com') {
  const [user] = await db.insert(users).values({ name: 'Ada Lovelace', email }).returning({ id: users.id })
  if (!user) throw new Error(`setup: user ${email}`)
  return user.id
}

async function createOrganization(db: Awaited<ReturnType<typeof createTestDb>>, slug: string) {
  const [organization] = await db.insert(organizations).values({ name: slug, slug }).returning({ id: organizations.id })
  if (!organization) throw new Error(`setup: organization ${slug}`)
  return organization.id
}

let db: Awaited<ReturnType<typeof createTestDb>>
let activity: ActivityGateway
let actors: ActorNames
let orgA: number
let orgB: number
beforeAll(async () => {
  db = await createTestDb()
  activity = createActivityStore(db)
  const users = createUserStore(db, createMembershipStore)
  actors = { namesOf: (ids) => users.findNames(ids) }
  orgA = await createOrganization(db, 'a')
  orgB = await createOrganization(db, 'b')
})
afterAll(() => db.$client.close())

const task = (entityId: number, organizationId = orgA) => ({ organizationId, entityType: 'task', entityId }) as const

describe('recordActivity', () => {
  test('writes a user event, and a system event when there is no actor', async () => {
    const actorUserId = await createUser(db, 'record@example.com')
    await recordActivity(activity, { ...task(100), actorUserId, action: 'task.created' })
    await recordActivity(activity, {
      ...task(100),
      actorUserId: null,
      action: 'task.updated',
      changes: [{ field: 'title' }],
    })
    const rows = await db.select().from(activityEvents).where(eq(activityEvents.entityId, 100))
    expect(rows.map(({ actorType, actorUserId: id, changes }) => ({ actorType, id, changes }))).toEqual([
      { actorType: 'user', id: actorUserId, changes: [] },
      { actorType: 'system', id: null, changes: [{ field: 'title' }] },
    ])
  })

  test('rolls back with the transaction it was written in', async () => {
    const actorUserId = await createUser(db, 'rollback@example.com')
    await db
      .transaction(async (tx) => {
        await recordActivity(createActivityStore(tx), { ...task(101), actorUserId, action: 'task.created' })
        throw new Error('the write failed')
      })
      .catch(() => {})
    expect(await db.$count(activityEvents, eq(activityEvents.entityId, 101))).toBe(0)
  })

  test('refuses an input outside the contract before writing', async () => {
    const refused = await recordActivity(activity, { ...task(102), actorUserId: null, action: 'created' }).then(
      () => false,
      () => true,
    )
    expect(refused).toBe(true)
    expect(await db.$count(activityEvents, eq(activityEvents.entityId, 102))).toBe(0)
  })
})

describe('recordActivities', () => {
  test('writes every event, and none when one is outside the contract', async () => {
    const actorUserId = await createUser(db, 'batch@example.com')
    await recordActivities(activity, [
      { ...task(103), actorUserId, action: 'task.link_added' },
      { ...task(104), actorUserId, action: 'task.link_added' },
    ])
    expect(await db.$count(activityEvents, eq(activityEvents.action, 'task.link_added'))).toBe(2)
    const refused = await recordActivities(activity, [
      { ...task(105), actorUserId, action: 'task.link_added' },
      { ...task(105), actorUserId, action: 'added' },
    ]).then(
      () => false,
      () => true,
    )
    expect(refused).toBe(true)
    expect(await db.$count(activityEvents, eq(activityEvents.entityId, 105))).toBe(0)
  })
})

describe('listActivity', () => {
  test('pages the events of one record, newest first, with the actor', async () => {
    const actorUserId = await createUser(db, 'list@example.com')
    const at = (minute: number) => new Date(Date.UTC(2026, 9, 1, 12, minute))
    await db.insert(activityEvents).values([
      { ...task(200), actorType: 'user', actorUserId, action: 'task.created', occurredAt: at(0) },
      { ...task(200), actorType: 'user', actorUserId, action: 'task.updated', occurredAt: at(2) },
      // Inserted later with an earlier time: the order follows occurred_at, not the id.
      { ...task(200), actorType: 'system', action: 'task.reopened', occurredAt: at(1) },
      { ...task(201), actorType: 'user', actorUserId, action: 'task.created', occurredAt: at(3) },
    ])

    const first = await listActivity(activity, actors, { ...task(200), limit: 2 })
    expect(first.items.map(({ action }) => action)).toEqual(['task.updated', 'task.reopened'])
    expect(first.items[0]?.actor).toEqual({ id: actorUserId, name: 'Ada Lovelace' })
    expect(first.items[1]?.actor).toBeNull()
    expect(first.nextCursor).toBe(first.items[1]?.id ?? -1)

    const second = await listActivity(activity, actors, {
      ...task(200),
      limit: 2,
      cursor: first.nextCursor ?? undefined,
    })
    expect(second.items.map(({ action }) => action)).toEqual(['task.created'])
    expect(second.nextCursor).toBeNull()
  })

  test('answers no actor once the user is deleted, and an empty page for a record with no events', async () => {
    const actorUserId = await createUser(db, 'gone@example.com')
    await recordActivity(activity, { ...task(300), actorUserId, action: 'task.created' })
    await db.delete(users).where(eq(users.id, actorUserId))
    const page = await listActivity(activity, actors, { ...task(300), limit: 5 })
    expect(page.items[0]).toMatchObject({ actorType: 'user', actor: null })
    expect(await listActivity(activity, actors, { ...task(301), limit: 5 })).toEqual({ items: [], nextCursor: null })
  })

  test('keeps only the actions of the given prefix', async () => {
    const actorUserId = await createUser(db, 'prefix@example.com')
    await recordActivity(activity, { ...task(400), actorUserId, action: 'task.created' })
    await recordActivity(activity, { ...task(400), actorUserId, action: 'task_comment.created' })
    const page = await listActivity(activity, actors, { ...task(400), limit: 5, actionPrefix: 'task' })
    expect(page.items.map(({ action }) => action)).toEqual(['task.created'])
    expect((await listActivity(activity, actors, { ...task(400), limit: 5 })).items).toHaveLength(2)
  })

  test('never lists the events of another organization, even for the same record id', async () => {
    await recordActivity(activity, { ...task(500, orgB), actorUserId: null, action: 'task.created' })
    expect((await listActivity(activity, actors, { ...task(500), limit: 5 })).items).toEqual([])
  })
})

describe('as the api role', () => {
  test('reads and writes inside withOrganization only, and sees nothing of another organization', async () => {
    await db.execute(sql.raw(`set role ${APP_ROLE}`))
    try {
      await withOrganization(db, orgA, (tx) =>
        recordActivity(createActivityStore(tx), { ...task(600), actorUserId: null, action: 'task.created' }),
      )
      const inside = await withOrganization(db, orgA, (tx) =>
        listActivity(createActivityStore(tx), actors, { ...task(600), limit: 5 }),
      )
      expect(inside.items.map(({ action }) => action)).toEqual(['task.created'])
      expect((await listActivity(activity, actors, { ...task(600), limit: 5 })).items).toEqual([])
      const writeElsewhere = await withOrganization(db, orgB, (tx) =>
        recordActivity(createActivityStore(tx), { ...task(601), actorUserId: null, action: 'task.created' }),
      ).then(
        () => 'written',
        () => 'refused',
      )
      expect(writeElsewhere).toBe('refused')
    } finally {
      await db.execute(sql.raw('reset role'))
    }
  })
})

describe('what an activity event shows', () => {
  test('listActivity returns exactly the fields of activityEventResponse', async () => {
    const actorUserId = await createUser(db, 'fields@example.com')
    const organizationId = await createOrganization(db, 'fields')
    const record = { organizationId, entityType: 'task', entityId: 1 } as const
    await recordActivity(activity, { ...record, actorUserId, action: 'task.created' })
    const [event] = (await listActivity(activity, actors, { ...record, limit: 1 })).items
    expect(Object.keys(event ?? {}).sort()).toEqual(Object.keys(activityEventResponse.shape).sort())
    expect(activityEventResponse.parse(event)).toEqual(event as never)
  })
})
