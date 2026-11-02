import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import type { Database } from '../src'
import { organizations, records, tasks, users } from '../src/schemas'
import { createPostgresTestDb } from '../src/testing'

// What could go wrong: Bun SQL hands `integer[]` back as an array-like that is not an `Array`, so a Zod
// `z.array(z.number())` rejects `reminderOffsetsMinutes`. Only the production driver shows it: `bun run test:pg`
// sets the URL (the Postgres of docker compose); without it, as in `bun test`, the file is skipped.

const url = process.env.TEST_POSTGRES_URL

describe.skipIf(!url)('integer[] columns on PostgreSQL (Bun SQL)', () => {
  let db: Database
  let drop: () => Promise<void>
  beforeAll(async () => {
    ;({ db, drop } = await createPostgresTestDb(url as string))
  })
  afterAll(() => drop())

  test('reminderOffsetsMinutes reads back as a plain number[] that z.array(z.number()) accepts', async () => {
    const [user] = await db.insert(users).values({ name: 'Ada', email: 'ada@example.com' }).returning()
    const [organization] = await db.insert(organizations).values({ name: 'Ws', slug: 'ws' }).returning()
    if (!user || !organization) throw new Error('setup: insert')
    const [record] = await db.insert(records).values({ type: 'task', organizationId: organization.id }).returning()
    if (!record) throw new Error('setup: record')
    await db.insert(tasks).values({
      id: record.id,
      organizationId: organization.id,
      title: 'With reminders',
      dueAt: new Date('2030-01-01T00:00:00Z'),
      reminderOffsetsMinutes: [30, 10],
      createdByUserId: user.id,
    })

    const [row] = await db.select().from(tasks).where(eq(tasks.id, record.id))
    expect(Array.isArray(row?.reminderOffsetsMinutes)).toBe(true)
    expect(row?.reminderOffsetsMinutes).toEqual([30, 10])
    expect(z.array(z.number()).safeParse(row?.reminderOffsetsMinutes).success).toBe(true)
  })

  test('the default empty array reads back as an Array too', async () => {
    const [user] = await db.insert(users).values({ name: 'Grace', email: 'grace@example.com' }).returning()
    const [organization] = await db.insert(organizations).values({ name: 'Ws 2', slug: 'ws-2' }).returning()
    if (!user || !organization) throw new Error('setup: insert')
    const [record] = await db.insert(records).values({ type: 'task', organizationId: organization.id }).returning()
    if (!record) throw new Error('setup: record')
    await db
      .insert(tasks)
      .values({ id: record.id, organizationId: organization.id, title: 'No reminders', createdByUserId: user.id })

    const [row] = await db.select().from(tasks).where(eq(tasks.id, record.id))
    expect(Array.isArray(row?.reminderOffsetsMinutes)).toBe(true)
    expect(row?.reminderOffsetsMinutes).toEqual([])
  })
})
