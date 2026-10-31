import { beforeAll, describe, expect, test } from 'bun:test'
import { agendaEntries, records } from '@tc96/database/schemas'
import { createTestDb, seedWorkspaces } from '@tc96/database/testing'
import { isSqlState } from '@tc96/shared'
import { eq } from 'drizzle-orm'

// The table holds what the contract states, so a write that skips the contract still cannot store a bad entry.

type Db = Awaited<ReturnType<typeof createTestDb>>
let db: Db
let a: { organizationId: number; ownerId: number }
let b: { organizationId: number }

beforeAll(async () => {
  db = await createTestDb()
  ;({ a, b } = await seedWorkspaces(db))
})

async function entry(organizationId: number, values: Partial<typeof agendaEntries.$inferInsert> = {}) {
  const [record] = await db
    .insert(records)
    .values({ type: 'agenda_entry', organizationId })
    .returning({ id: records.id })
  if (!record) throw new Error('setup: record not created')
  return {
    id: record.id,
    organizationId,
    organizerUserId: a.ownerId,
    title: 'E',
    startsAt: START,
    endsAt: START,
    ...values,
  }
}

async function failsWith(query: PromiseLike<unknown>, code: '23503' | '23514') {
  const error = await Promise.resolve(query).then(
    () => null,
    (caught: unknown) => caught,
  )
  expect(error, 'the write should have failed').not.toBeNull()
  expect(isSqlState(error, code)).toBe(true)
}

const START = new Date('2026-11-01T10:00:00.000Z')

describe('agenda_entries table', () => {
  test('defaults: not all-day, not cancelled, no description or location', async () => {
    const [row] = await db
      .insert(agendaEntries)
      .values(await entry(a.organizationId))
      .returning()
    expect(row).toMatchObject({ isAllDay: false, cancelledAt: null, description: null, location: null })
  })

  test('an entry of another workspace than its record is refused (23503)', async () => {
    const values = await entry(a.organizationId)
    await failsWith(db.insert(agendaEntries).values({ ...values, organizationId: b.organizationId }), '23503')
  })

  test('the end before the start is refused (23514), equal accepted', async () => {
    await failsWith(
      db.insert(agendaEntries).values(await entry(a.organizationId, { endsAt: new Date(START.getTime() - 60_000) })),
      '23514',
    )
    await db.insert(agendaEntries).values(await entry(a.organizationId, { endsAt: START }))
  })

  test('cancelling keeps the row (AC-30)', async () => {
    const values = await entry(a.organizationId)
    await db.insert(agendaEntries).values(values)
    await db.update(agendaEntries).set({ cancelledAt: new Date() }).where(eq(agendaEntries.id, values.id))
    const rows = await db.select().from(agendaEntries).where(eq(agendaEntries.id, values.id))
    expect(rows).toHaveLength(1)
    expect(rows[0]?.cancelledAt).not.toBeNull()
  })

  test('deleting the record deletes the entry', async () => {
    const values = await entry(a.organizationId)
    await db.insert(agendaEntries).values(values)
    await db.delete(records).where(eq(records.id, values.id))
    expect(await db.select().from(agendaEntries).where(eq(agendaEntries.id, values.id))).toHaveLength(0)
  })
})
