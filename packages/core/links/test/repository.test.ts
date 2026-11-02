import { beforeAll, describe, expect, test } from 'bun:test'
import { agendaEntries, recordLinks, records, tasks } from '@tc96/database/schemas'
import { createTestDb, seedWorkspaces } from '@tc96/database/testing'
import { isSqlState } from '@tc96/shared'
import type { Scope } from '@tc96/records/contract'
import { eq, inArray } from 'drizzle-orm'
import { createRecordLink, listRecordLinks, recordLinkResponse, removeRecordLink } from '../src'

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

const newRecord = async (organizationId: number, type: 'task' | 'agenda_entry') => {
  const [row] = await db.insert(records).values({ type, organizationId }).returning({ id: records.id })
  if (!row) throw new Error('setup: record not created')
  return row.id
}

const newTask = async (organizationId: number, createdByUserId: number, title = 'Task') => {
  const id = await newRecord(organizationId, 'task')
  await db.insert(tasks).values({ id, organizationId, title, createdByUserId })
  return { type: 'task' as const, id }
}

const newEntry = async (organizationId: number, organizerUserId: number, title = 'Entry') => {
  const id = await newRecord(organizationId, 'agenda_entry')
  await db
    .insert(agendaEntries)
    .values({ id, organizationId, organizerUserId, title, startsAt: new Date(), endsAt: new Date(Date.now() + 1000) })
  return { type: 'agenda_entry' as const, id }
}

// What the adapters answer, simplified: a record is readable unless it is in `hidden`.
// One readable adapter per type, as the api's composition root passes them (ADR-0002 §5): each throws when it is asked
// about an id that is not a record of its own type, and logs what it was asked.
const calls: { type: string; ids: number[] }[] = []
const adapter = (hidden: number[] = []) => ({
  readable: Object.fromEntries(
    (['task', 'agenda_entry'] as const).map((type) => [
      type,
      async (_db: unknown, _scope: unknown, ids: number[]) => {
        calls.push({ type, ids })
        const rows = await db
          .select({ id: records.id, type: records.type })
          .from(records)
          .where(inArray(records.id, ids))
        if (rows.some((row) => row.type !== type))
          throw new Error(`the ${type} adapter was asked about ${ids.join(',')}`)
        return new Set(ids.filter((id) => !hidden.includes(id)))
      },
    ]),
  ) as Record<'task' | 'agenda_entry', (db: Db, scope: Scope, ids: number[]) => Promise<Set<number>>>,
  titles: async (refs: { type: string; id: number }[]) => {
    const found = new Map<number, string>()
    for (const { id } of refs) {
      const [task] = await db.select({ title: tasks.title }).from(tasks).where(eq(tasks.id, id))
      const [entry] = await db
        .select({ title: agendaEntries.title })
        .from(agendaEntries)
        .where(eq(agendaEntries.id, id))
      const title = task?.title ?? entry?.title
      if (title !== undefined) found.set(id, title)
    }
    return found
  },
})

const failure = (query: PromiseLike<unknown>) =>
  Promise.resolve(query).then(
    () => null,
    (caught: unknown) => caught,
  )

describe('the record links repository', () => {
  test('C71: a link shows the other end with its title from both ends, and one row per pair', async () => {
    const task = await newTask(a.organizationId, a.ownerId, 'Prepare')
    const entry = await newEntry(a.organizationId, a.ownerId, 'Kick-off')
    const created = await createRecordLink(db, scopeA(), { from: task, to: entry }, adapter())
    if (typeof created === 'string') throw new Error(created)
    expect(created.other).toEqual({ ...entry, title: 'Kick-off' })

    const fromTask = await listRecordLinks(db, scopeA(), task, adapter())
    const fromEntry = await listRecordLinks(db, scopeA(), entry, adapter())
    expect(fromTask).toEqual([{ id: created.id, other: { ...entry, title: 'Kick-off' } }])
    expect(fromEntry).toEqual([{ id: created.id, other: { ...task, title: 'Prepare' } }])
    expect(recordLinkResponse.safeParse(fromTask === 'not-found' ? null : fromTask[0]).success).toBe(true)

    expect(await createRecordLink(db, scopeA(), { from: task, to: entry }, adapter())).toBe('duplicate')
    expect(await createRecordLink(db, scopeA(), { from: entry, to: task }, adapter())).toBe('duplicate')
    expect(await listRecordLinks(db, scopeA(), task, adapter())).toHaveLength(1)
  })

  test('titles are asked with typed refs, and only for the ends the caller may read', async () => {
    const open = await newTask(a.organizationId, a.ownerId, 'Open')
    const restricted = await newTask(a.organizationId, a.ownerId, 'Restricted')
    const entry = await newEntry(a.organizationId, a.ownerId, 'Visible')
    for (const to of [restricted, entry]) await createRecordLink(db, scopeA(), { from: open, to }, adapter())

    const asked: { type: string; id: number }[][] = []
    const base = adapter([restricted.id])
    const spy = {
      ...base,
      titles: async (refs: { type: string; id: number }[]) => {
        asked.push(refs)
        return base.titles(refs)
      },
    }
    const links = await listRecordLinks(db, scopeA(a.memberId), open, spy)
    if (links === 'not-found') throw new Error(links)
    expect(links.map((link) => link.other.title)).toEqual(['Visible'])
    expect(asked).toEqual([[{ type: 'agenda_entry', id: entry.id }]])
  })

  test('C71: a self-link is refused', async () => {
    const task = await newTask(a.organizationId, a.ownerId)
    expect(await createRecordLink(db, scopeA(), { from: task, to: task }, adapter())).toBe('self-link')
  })

  test('a type that cannot be linked, or a wrong type for the id, is not-found', async () => {
    const task = await newTask(a.organizationId, a.ownerId)
    const entry = await newEntry(a.organizationId, a.ownerId)
    expect(await createRecordLink(db, scopeA(), { from: task, to: { type: 'note', id: entry.id } }, adapter())).toBe(
      'not-found',
    )
    expect(await createRecordLink(db, scopeA(), { from: task, to: { type: 'task', id: entry.id } }, adapter())).toBe(
      'not-found',
    )
  })

  test("C73: B's record is not-found to link to and to list, and a link to it was never written", async () => {
    const mine = await newTask(a.organizationId, a.ownerId)
    const theirs = await newEntry(b.organizationId, b.ownerId)
    expect(await createRecordLink(db, scopeA(), { from: mine, to: theirs }, adapter())).toBe('not-found')
    expect(await listRecordLinks(db, scopeA(), theirs, adapter())).toBe('not-found')
    expect(await listRecordLinks(db, scopeB(), theirs, adapter())).toEqual([])
    expect(await db.select().from(recordLinks).where(eq(recordLinks.fromRecordId, mine.id))).toHaveLength(0)
  })

  test('C181: a link to a record the caller cannot read is hidden from them and cannot be made', async () => {
    const open = await newTask(a.organizationId, a.ownerId, 'Open')
    const restricted = await newTask(a.organizationId, a.ownerId, 'Restricted')
    const link = await createRecordLink(db, scopeA(), { from: open, to: restricted }, adapter())
    if (typeof link === 'string') throw new Error(link)

    const blind = adapter([restricted.id])
    expect(await listRecordLinks(db, scopeA(a.memberId), open, blind)).toEqual([])
    expect(await listRecordLinks(db, scopeA(a.memberId), restricted, blind)).toBe('not-found')
    expect(await listRecordLinks(db, scopeA(), open, adapter())).toHaveLength(1)

    const other = await newEntry(a.organizationId, a.ownerId)
    expect(await createRecordLink(db, scopeA(a.memberId), { from: other, to: restricted }, blind)).toBe('not-found')
    expect(await createRecordLink(db, scopeA(a.memberId), { from: restricted, to: other }, blind)).toBe('not-found')
  })

  test('ADR-0002 §5: each adapter is asked only about ids of its own type, and a restricted task linked to an entry stays hidden', async () => {
    const restricted = await newTask(a.organizationId, a.ownerId, 'Restricted')
    const entry = await newEntry(a.organizationId, a.ownerId, 'Open entry')
    const blind = adapter([restricted.id])

    calls.length = 0
    // The caller reads the entry but not the task: the link is not made, and the entry adapter never saw the task's id.
    expect(await createRecordLink(db, scopeA(a.memberId), { from: entry, to: restricted }, blind)).toBe('not-found')
    expect(calls).toContainEqual({ type: 'task', ids: [restricted.id] })
    expect(calls).toContainEqual({ type: 'agenda_entry', ids: [entry.id] })

    const link = await createRecordLink(db, scopeA(), { from: restricted, to: entry }, adapter())
    if (typeof link === 'string') throw new Error(link)

    calls.length = 0
    expect(await listRecordLinks(db, scopeA(a.memberId), entry, blind)).toEqual([])
    expect(await removeRecordLink(db, scopeA(a.memberId), link.id, blind)).toBe('not-found')
    expect(await listRecordLinks(db, scopeA(), entry, adapter())).toHaveLength(1)
    for (const call of calls) {
      expect(call.ids).toEqual(call.type === 'task' ? [restricted.id] : [entry.id])
    }
  })

  test('C182: a member who reads both ends removes the link, and one who cannot read an end cannot', async () => {
    const x = await newTask(a.organizationId, a.ownerId)
    const y = await newEntry(a.organizationId, a.ownerId)
    const link = await createRecordLink(db, scopeA(), { from: x, to: y }, adapter())
    if (typeof link === 'string') throw new Error(link)

    expect(await removeRecordLink(db, scopeA(a.memberId), link.id, adapter([y.id]))).toBe('not-found')
    expect(await listRecordLinks(db, scopeA(), x, adapter())).toHaveLength(1)
    expect(await removeRecordLink(db, scopeB(), link.id, adapter())).toBe('not-found')
    expect(await listRecordLinks(db, scopeA(), x, adapter())).toHaveLength(1)

    expect(await removeRecordLink(db, scopeA(a.memberId), link.id, adapter())).toBe(true)
    expect(await listRecordLinks(db, scopeA(), x, adapter())).toEqual([])
    expect(await listRecordLinks(db, scopeA(), y, adapter())).toEqual([])
    expect(await removeRecordLink(db, scopeA(), link.id, adapter())).toBe('not-found')
  })

  test('I17: a link row with a nonexistent end, or an end of B under A, is refused (23503)', async () => {
    const mine = await newTask(a.organizationId, a.ownerId)
    const theirs = await newTask(b.organizationId, b.ownerId)
    const missing = await failure(
      db.insert(recordLinks).values({ organizationId: a.organizationId, fromRecordId: mine.id, toRecordId: 999_999 }),
    )
    const foreign = await failure(
      db.insert(recordLinks).values({ organizationId: a.organizationId, fromRecordId: mine.id, toRecordId: theirs.id }),
    )
    expect(isSqlState(missing, '23503')).toBe(true)
    expect(isSqlState(foreign, '23503')).toBe(true)
  })

  test('I18: deleting a record leaves none of its links', async () => {
    const x = await newTask(a.organizationId, a.ownerId)
    const y = await newEntry(a.organizationId, a.ownerId)
    await createRecordLink(db, scopeA(), { from: x, to: y }, adapter())
    await db.delete(records).where(eq(records.id, x.id))
    expect(await db.select().from(recordLinks).where(eq(recordLinks.toRecordId, y.id))).toHaveLength(0)
  })
})
