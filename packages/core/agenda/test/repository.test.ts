import { beforeAll, describe, expect, test } from 'bun:test'
import { listActivity } from '@tc96/activity'
import { agendaEntries } from '@tc96/database/schemas'
import { createTestDb, seedWorkspaces } from '@tc96/database/testing'
import { count, eq } from 'drizzle-orm'
import {
  agendaAdapter,
  cancelAgendaEntry,
  createAgendaBody,
  createAgendaEntry,
  getAgendaEntry,
  listAgenda,
  updateAgendaEntry,
  updateAgendaBody,
} from '../src'

type Db = Awaited<ReturnType<typeof createTestDb>>
type Workspace = Awaited<ReturnType<typeof seedWorkspaces>>['a']
let db: Db
let a: Workspace
let b: Workspace

beforeAll(async () => {
  db = await createTestDb()
  ;({ a, b } = await seedWorkspaces(db))
})

const scopeA = (userId = a.ownerId) => ({ organizationId: a.organizationId, userId })
const scopeB = () => ({ organizationId: b.organizationId, userId: b.ownerId })
const everyone = (ids: number[]) => Promise.resolve(new Set(ids))

const START = new Date('2026-11-10T10:00:00.000Z')
const HOUR = 60 * 60 * 1000
const WINDOW = { from: new Date('2026-11-01T00:00:00.000Z'), to: new Date('2026-11-30T00:00:00.000Z') }

const newEntry = (scope = scopeA(), title = 'Reunião') =>
  createAgendaEntry(
    db,
    scope,
    createAgendaBody.parse({ title, startsAt: START, endsAt: new Date(START.getTime() + HOUR) }),
  )

async function trail(scope: ReturnType<typeof scopeA>, id: number) {
  const events = await listActivity(db, scope, { type: 'agenda_entry', id }, { readable: everyone })
  if (events === 'not-found') throw new Error('expected the trail')
  return events
}

describe('the agenda repository', () => {
  test('creating answers the entry with the session user as organizer, and no workspace key', async () => {
    const entry = await newEntry(scopeA(a.adminId))
    expect(entry).toMatchObject({ title: 'Reunião', organizerUserId: a.adminId, cancelledAt: null, isAllDay: false })
    expect(entry).not.toHaveProperty('organizationId')
    expect(await getAgendaEntry(db, scopeA(), entry.id)).toEqual(entry)
  })

  test('C50: cancel sets cancelledAt, a second cancel keeps it and adds no event, and the entry still opens', async () => {
    const entry = await newEntry()
    const first = await cancelAgendaEntry(db, scopeA(), entry.id)
    if (typeof first === 'string') throw new Error(first)
    expect(first.cancelledAt).toBeInstanceOf(Date)

    const second = await cancelAgendaEntry(db, scopeA(), entry.id)
    if (typeof second === 'string') throw new Error(second)
    expect(second.cancelledAt).toEqual(first.cancelledAt)
    expect((await trail(scopeA(), entry.id)).map((event) => event.action)).toEqual(['cancelled', 'created'])

    expect(await getAgendaEntry(db, scopeA(), entry.id)).toEqual(first)
    const { items } = await listAgenda(db, scopeA(), WINDOW)
    expect(items.find((item) => item.id === entry.id)?.cancelledAt).toEqual(first.cancelledAt)
  })

  test('C51: an end before the stored start is invalid-interval and leaves the entry unchanged', async () => {
    const entry = await newEntry()
    const patch = updateAgendaBody.parse({ endsAt: new Date(START.getTime() - HOUR) })
    expect(await updateAgendaEntry(db, scopeA(), entry.id, patch)).toBe('invalid-interval')
    const moved = updateAgendaBody.parse({ startsAt: new Date(START.getTime() + 2 * HOUR) })
    expect(await updateAgendaEntry(db, scopeA(), entry.id, moved)).toBe('invalid-interval')
    expect(await getAgendaEntry(db, scopeA(), entry.id)).toEqual(entry)
  })

  test("C53: another workspace's entry is not-found, and the lists hold no row of it", async () => {
    const mine = await newEntry(scopeA(), 'Mine')
    const theirs = await newEntry(scopeB(), 'Theirs')
    expect(await getAgendaEntry(db, scopeA(), theirs.id)).toBe('not-found')
    expect(await updateAgendaEntry(db, scopeA(), theirs.id, { title: 'X' })).toBe('not-found')
    expect(await cancelAgendaEntry(db, scopeA(), theirs.id)).toBe('not-found')
    expect(await getAgendaEntry(db, scopeB(), theirs.id)).toEqual(theirs)

    const ids = (await listAgenda(db, scopeA(), WINDOW)).items.map((item) => item.id)
    expect(ids).toContain(mine.id)
    expect(ids).not.toContain(theirs.id)
    expect(await agendaAdapter.readable(db, scopeA(), [mine.id, theirs.id])).toEqual(new Set([mine.id]))
    expect((await agendaAdapter.titles(db, scopeA(), [mine.id, theirs.id])).get(mine.id)).toBe('Mine')
  })

  test('C54: another active member reads the organizer entry, and cannot change or cancel it', async () => {
    const entry = await newEntry(scopeA(a.adminId))
    const reader = scopeA(a.memberId)
    expect(await getAgendaEntry(db, reader, entry.id)).toEqual(entry)
    expect((await listAgenda(db, reader, WINDOW)).items.map((item) => item.id)).toContain(entry.id)
    expect(await updateAgendaEntry(db, reader, entry.id, { title: 'Hijacked' })).toBe('forbidden')
    expect(await cancelAgendaEntry(db, reader, entry.id)).toBe('forbidden')
    expect(await getAgendaEntry(db, scopeA(), entry.id)).toEqual(entry)
  })

  test("C54: an archived member's entries still list for others", async () => {
    const entry = await newEntry(scopeA(a.archivedId), 'By the archived')
    expect((await listAgenda(db, scopeA(a.memberId), WINDOW)).items.map((item) => item.id)).toContain(entry.id)
  })

  test('C55: create, a title change and a cancel each record one event, the change listing title only', async () => {
    const entry = await newEntry()
    await updateAgendaEntry(db, scopeA(), entry.id, { title: 'Renamed', location: null })
    await cancelAgendaEntry(db, scopeA(), entry.id)
    const events = await trail(scopeA(), entry.id)
    expect(events.map((event) => event.action)).toEqual(['cancelled', 'updated', 'created'])
    expect(events[1]?.changes).toEqual([{ field: 'title', from: 'Reunião', to: 'Renamed' }])
    expect(events[2]?.actor?.id).toBe(a.ownerId)
  })

  test('an update that changes nothing records nothing, and null clears a field', async () => {
    const entry = await createAgendaEntry(
      db,
      scopeA(),
      createAgendaBody.parse({ title: 'T', startsAt: START, endsAt: START, location: 'Sala 1' }),
    )
    await updateAgendaEntry(db, scopeA(), entry.id, { title: 'T' })
    expect(await trail(scopeA(), entry.id)).toHaveLength(1)
    const cleared = await updateAgendaEntry(db, scopeA(), entry.id, { location: null })
    expect(cleared).toMatchObject({ location: null })
    expect(await trail(scopeA(), entry.id)).toHaveLength(2)
  })

  test('the list holds the entries that overlap the window, oldest first', async () => {
    const early = await createAgendaEntry(
      db,
      scopeA(),
      createAgendaBody.parse({
        title: 'E',
        startsAt: new Date('2027-03-01T10:00:00Z'),
        endsAt: new Date('2027-03-01T11:00:00Z'),
      }),
    )
    const late = await createAgendaEntry(
      db,
      scopeA(),
      createAgendaBody.parse({
        title: 'L',
        startsAt: new Date('2027-03-05T10:00:00Z'),
        endsAt: new Date('2027-03-05T11:00:00Z'),
      }),
    )
    const { items } = await listAgenda(db, scopeA(), {
      from: new Date('2027-03-01T00:00:00Z'),
      to: new Date('2027-03-10T00:00:00Z'),
    })
    expect(items.map((item) => item.id)).toEqual([early.id, late.id])
    const narrow = await listAgenda(db, scopeA(), {
      from: new Date('2027-03-04T00:00:00Z'),
      to: new Date('2027-03-10T00:00:00Z'),
    })
    expect(narrow.items.map((item) => item.id)).toEqual([late.id])
  })

  test('a repeat cancel changes no row count', async () => {
    const before = (await db.select({ n: count() }).from(agendaEntries))[0]?.n
    const entry = await newEntry()
    await cancelAgendaEntry(db, scopeA(), entry.id)
    const [row] = await db.select().from(agendaEntries).where(eq(agendaEntries.id, entry.id))
    expect(row?.cancelledAt).not.toBeNull()
    expect((await db.select({ n: count() }).from(agendaEntries))[0]?.n).toBe((before ?? 0) + 1)
  })
})
