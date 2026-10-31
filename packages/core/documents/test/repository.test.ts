import { beforeAll, describe, expect, mock, test } from 'bun:test'
import { agendaEntries, documents, members, organizations, records, tasks, users } from '@tc96/database/schemas'
import { seedDocuments } from '@tc96/database/seeds'
import { createTestDb, seedWorkspaces } from '@tc96/database/testing'
import { listActivity } from '@tc96/activity'
import { documentKey } from '@tc96/storage'
import { and, count, eq } from 'drizzle-orm'
import {
  confirmDocument,
  createLinkDocument,
  DOCUMENT_QUOTA_BYTES,
  documentAdapter,
  documentBody,
  documentResponse,
  getDownloadable,
  listDocuments,
  reserveFile,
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

// A workspace of its own per test: the quota is workspace-wide, so no test may see another's files. Same shape as
// `seedWorkspaces`' fixture (owner, admin, member, archived), built without a migration run.
let counter = 0
async function newWorkspace(): Promise<Workspace> {
  counter += 1
  const slug = `documents-${counter}`
  const [organization] = await db.insert(organizations).values({ name: slug, slug }).returning({ id: organizations.id })
  const ids: number[] = []
  for (const [label, role, archivedAt] of [
    ['owner', 'owner', null],
    ['second-owner', 'owner', null],
    ['admin', 'admin', null],
    ['member', 'member', null],
    ['archived', 'member', new Date()],
  ] as const) {
    const [user] = await db
      .insert(users)
      .values({ name: `${label} of ${slug}`, email: `${label}@${slug}.example.com` })
      .returning({ id: users.id })
    await db.insert(members).values({ organizationId: organization!.id, userId: user!.id, role, archivedAt })
    ids.push(user!.id)
  }
  const [ownerId, secondOwnerId, adminId, memberId, archivedId] = ids as [number, number, number, number, number]
  return { organizationId: organization!.id, slug, ownerId, secondOwnerId, adminId, memberId, archivedId }
}

const scope = (w: Workspace, userId = w.ownerId) => ({ organizationId: w.organizationId, userId })
const everyone = (ids: number[]) => Promise.resolve(new Set(ids))
const nobody = () => Promise.resolve(new Set<number>())

async function newTask(w: Workspace) {
  const [record] = await db
    .insert(records)
    .values({ type: 'task', organizationId: w.organizationId })
    .returning({ id: records.id })
  await db
    .insert(tasks)
    .values({ id: record!.id, organizationId: w.organizationId, title: 'T', createdByUserId: w.ownerId })
  return { type: 'task' as const, id: record!.id }
}

// An available file already stored, for filling the quota.
async function storedFile(w: Workspace, targetId: number, userId: number, sizeBytes: number) {
  const [record] = await db
    .insert(records)
    .values({ type: 'document', organizationId: w.organizationId })
    .returning({ id: records.id })
  await db.insert(documents).values({
    id: record!.id,
    organizationId: w.organizationId,
    targetRecordId: targetId,
    kind: 'file',
    status: 'available',
    name: 'stored.bin',
    sizeBytes,
    contentType: 'application/octet-stream',
    createdByUserId: userId,
    confirmedAt: new Date(),
  })
}

// A fresh workspace-sized situation: members X (owner) and Y (archived) hold quota − 10 bytes together.
async function fullWorkspace(w: Workspace, free = 10) {
  const target = await newTask(w)
  await storedFile(w, target.id, w.ownerId, 1024 ** 3)
  await storedFile(w, target.id, w.archivedId, DOCUMENT_QUOTA_BYTES - free - 1024 ** 3)
  return target
}

const storage = (sizes: Record<string, number | null> = {}) => ({
  stat: mock(async (key: string) => (sizes[key] == null ? null : { size: sizes[key] })),
  deleteObject: mock(async (_key: string) => {}),
})
const fileBody = (target: { type: 'task'; id: number }, sizeBytes: number) =>
  ({ kind: 'file', target, name: 'a.pdf', sizeBytes, contentType: 'application/pdf' }) as const
// The trail, read through @tc96/activity: only that package names its table.
const eventsOf = async (w: Workspace, ref: { type: 'task'; id: number }) => {
  const events = await listActivity(db, scope(w), ref, { readable: everyone })
  if (events === 'not-found') throw new Error('expected the trail')
  return events
}

// Workspaces are isolated by their own tasks, so each test below builds its own.
describe('quota', () => {
  test('C58: exactly 5 GiB is accepted at confirm, one more byte at reserve is refused; pending and links do not count', async () => {
    const w = await newWorkspace()
    const target = await fullWorkspace(w)
    // pending reservations and a link do not count
    expect(
      await createLinkDocument(
        db,
        scope(w),
        { kind: 'link', target, name: 'L', url: 'https://example.com' },
        { readable: everyone },
      ),
    ).toMatchObject({ kind: 'link' })
    const pending = await reserveFile(db, scope(w), fileBody(target, 10), { readable: everyone })
    if (typeof pending === 'string') throw new Error(pending)
    expect(await reserveFile(db, scope(w), fileBody(target, 11), { readable: everyone })).toBe('quota-exceeded')
    const fake = storage({ [documentKey(w.organizationId, pending.id)]: 10 })
    const confirmed = await confirmDocument(db, scope(w), pending.id, fake)
    expect(confirmed).toMatchObject({ status: 'available', sizeBytes: 10 })
    expect(await reserveFile(db, scope(w), fileBody(target, 1), { readable: everyone })).toBe('quota-exceeded')
  })

  test('C178: stored 11 over a declared 10 at quota − 10 deletes the object and leaves the row pending', async () => {
    const w = await newWorkspace()
    const target = await fullWorkspace(w)
    const reserved = await reserveFile(db, scope(w), fileBody(target, 10), { readable: everyone })
    if (typeof reserved === 'string') throw new Error(reserved)
    const key = documentKey(w.organizationId, reserved.id)
    const fake = storage({ [key]: 11 })
    expect(await confirmDocument(db, scope(w), reserved.id, fake)).toBe('quota-exceeded')
    expect(fake.deleteObject).toHaveBeenCalledWith(key)
    const [row] = await db.select().from(documents).where(eq(documents.id, reserved.id))
    expect(row).toMatchObject({ status: 'pending', confirmedAt: null })
    expect(await eventsOf(w, target)).toHaveLength(0)
  })

  test('C180: two concurrent confirms of 10 bytes at quota − 10 give one available and one quota-exceeded', async () => {
    const w = await newWorkspace()
    const target = await fullWorkspace(w)
    // two reservations that each fit alone: reserve both before either is confirmed
    const first = await reserveFile(db, scope(w), fileBody(target, 10), { readable: everyone })
    const second = await reserveFile(db, scope(w, w.adminId), fileBody(target, 10), { readable: everyone })
    if (typeof first === 'string' || typeof second === 'string') throw new Error('setup')
    const fake = storage({
      [documentKey(w.organizationId, first.id)]: 10,
      [documentKey(w.organizationId, second.id)]: 10,
    })
    const results = await Promise.all([
      confirmDocument(db, scope(w), first.id, fake),
      confirmDocument(db, scope(w, w.adminId), second.id, fake),
    ])
    const outcomes = results.map((result) => (typeof result === 'string' ? result : result.status)).sort()
    expect(outcomes).toEqual(['available', 'quota-exceeded'])
  })

  test('I49: declared 10, stored 12 within quota stores 12', async () => {
    const w = await newWorkspace()
    const target = await newTask(w)
    const reserved = await reserveFile(db, scope(w), fileBody(target, 10), { readable: everyone })
    if (typeof reserved === 'string') throw new Error(reserved)
    const fake = storage({ [documentKey(w.organizationId, reserved.id)]: 12 })
    expect(await confirmDocument(db, scope(w), reserved.id, fake)).toMatchObject({ sizeBytes: 12 })
    const [row] = await db.select().from(documents).where(eq(documents.id, reserved.id))
    expect(row?.sizeBytes).toBe(12)
  })
})

describe('confirm', () => {
  test('C59: a reserved file reads back pending and is not in the available set', async () => {
    const w = await newWorkspace()
    const target = await newTask(w)
    const reserved = await reserveFile(db, scope(w), fileBody(target, 5), { readable: everyone })
    if (typeof reserved === 'string') throw new Error(reserved)
    expect(reserved).toMatchObject({ status: 'pending', confirmedAt: null, sizeBytes: 5 })
    const available = await db
      .select()
      .from(documents)
      .where(and(eq(documents.organizationId, w.organizationId), eq(documents.status, 'available')))
    expect(available).toHaveLength(0)
    // others do not see it listed; the uploader does, flagged pending
    const mine = await listDocuments(db, scope(w), target, { readable: everyone })
    expect(mine).toMatchObject([{ id: reserved.id, status: 'pending' }])
    expect(await listDocuments(db, scope(w, w.adminId), target, { readable: everyone })).toEqual([])
  })

  test('C60: another member confirming is not-found; the uploader repeating gets already-available', async () => {
    const w = await newWorkspace()
    const target = await newTask(w)
    const reserved = await reserveFile(db, scope(w), fileBody(target, 5), { readable: everyone })
    if (typeof reserved === 'string') throw new Error(reserved)
    const fake = storage({ [documentKey(w.organizationId, reserved.id)]: 5 })
    expect(await confirmDocument(db, scope(w, w.adminId), reserved.id, fake)).toBe('not-found')
    expect(await confirmDocument(db, scope(w), reserved.id, fake)).toMatchObject({ status: 'available' })
    expect(await confirmDocument(db, scope(w), reserved.id, fake)).toBe('already-available')
  })

  test('C179: confirm with no stored object is upload-missing, row pending, no event', async () => {
    const w = await newWorkspace()
    const target = await newTask(w)
    const reserved = await reserveFile(db, scope(w), fileBody(target, 5), { readable: everyone })
    if (typeof reserved === 'string') throw new Error(reserved)
    expect(await confirmDocument(db, scope(w), reserved.id, storage())).toBe('upload-missing')
    const [row] = await db.select().from(documents).where(eq(documents.id, reserved.id))
    expect(row?.status).toBe('pending')
    expect(await eventsOf(w, target)).toHaveLength(0)
  })
})

describe('read access', () => {
  test('C61: a reader of the target gets the document; one who cannot read the target gets not-found', async () => {
    const w = await newWorkspace()
    const target = await newTask(w)
    const link = await createLinkDocument(
      db,
      scope(w),
      { kind: 'link', target, name: 'L', url: 'https://example.com' },
      { readable: everyone },
    )
    if (typeof link === 'string') throw new Error(link)
    expect(await listDocuments(db, scope(w, w.memberId), target, { readable: everyone })).toMatchObject([
      { id: link.id },
    ])
    expect(await listDocuments(db, scope(w, w.memberId), target, { readable: nobody })).toBe('not-found')

    const reserved = await reserveFile(db, scope(w), fileBody(target, 5), { readable: everyone })
    if (typeof reserved === 'string') throw new Error(reserved)
    await confirmDocument(db, scope(w), reserved.id, storage({ [documentKey(w.organizationId, reserved.id)]: 5 }))
    const found = await getDownloadable(db, scope(w, w.memberId), reserved.id, { readable: everyone })
    expect(found).toMatchObject({ key: documentKey(w.organizationId, reserved.id), document: { id: reserved.id } })
    expect(await getDownloadable(db, scope(w, w.memberId), reserved.id, { readable: nobody })).toBe('not-found')
    // a link has no stored object
    expect(await getDownloadable(db, scope(w), link.id, { readable: everyone })).toBe('not-found')
    // a target of a type that takes no documents
    expect(await listDocuments(db, scope(w), { type: 'document', id: link.id }, { readable: everyone })).toBe(
      'not-found',
    )
  })

  test('C62: a link is available on creation', async () => {
    const w = await newWorkspace()
    const target = await newTask(w)
    const link = await createLinkDocument(
      db,
      scope(w),
      { kind: 'link', target, name: 'L', url: 'https://example.com' },
      { readable: everyone },
    )
    expect(link).toMatchObject({ kind: 'link', status: 'available', url: 'https://example.com' })
    if (typeof link !== 'string') expect(link.confirmedAt).toBeInstanceOf(Date)
  })

  test("C63: another workspace's document is not-found for every door, and its target is target-not-found", async () => {
    const ws = { a, b }
    const targetB = await newTask(ws.b)
    const linkB = await createLinkDocument(
      db,
      scope(ws.b),
      { kind: 'link', target: targetB, name: 'L', url: 'https://example.com' },
      { readable: everyone },
    )
    const reservedB = await reserveFile(db, scope(ws.b), fileBody(targetB, 5), { readable: everyone })
    if (typeof linkB === 'string' || typeof reservedB === 'string') throw new Error('setup')
    const wrong = { organizationId: ws.a.organizationId, userId: ws.b.ownerId }
    expect(
      await confirmDocument(db, wrong, reservedB.id, storage({ [documentKey(ws.b.organizationId, reservedB.id)]: 5 })),
    ).toBe('not-found')
    expect(await getDownloadable(db, scope(ws.a), linkB.id, { readable: everyone })).toBe('not-found')
    expect(await listDocuments(db, scope(ws.a), targetB, { readable: everyone })).toBe('not-found')
    expect(await reserveFile(db, scope(ws.a), fileBody(targetB, 5), { readable: everyone })).toBe('target-not-found')
    expect(
      await createLinkDocument(
        db,
        scope(ws.a),
        { kind: 'link', target: targetB, name: 'L', url: 'https://example.com' },
        { readable: everyone },
      ),
    ).toBe('target-not-found')
    expect([...(await documentAdapter.readable(db, scope(ws.a), [linkB.id]))]).toEqual([])
    expect((await documentAdapter.titles(db, scope(ws.b), [linkB.id])).get(linkB.id)).toBe('L')
  })
})

describe('trail', () => {
  test('C64: a confirmed file and a saved link each add one event with the document name; a reserve adds none', async () => {
    const w = await newWorkspace()
    const target = await newTask(w)
    const reserved = await reserveFile(db, scope(w), fileBody(target, 5), { readable: everyone })
    if (typeof reserved === 'string') throw new Error(reserved)
    expect(await eventsOf(w, target)).toHaveLength(0)
    await confirmDocument(db, scope(w), reserved.id, storage({ [documentKey(w.organizationId, reserved.id)]: 5 }))
    await createLinkDocument(
      db,
      scope(w, w.adminId),
      { kind: 'link', target, name: 'Site', url: 'https://example.com' },
      { readable: everyone },
    )
    const events = await eventsOf(w, target)
    // newest first: the link, then the confirmed file
    expect(events.map((event) => [event.action, event.documentName, event.actor?.id])).toEqual([
      ['document_attached', 'Site', w.adminId],
      ['document_attached', 'a.pdf', w.ownerId],
    ])
    for (const event of events) expect(event.at).toBeInstanceOf(Date)
  })
})

describe('records', () => {
  test("I14: deleting the target's records row leaves none of its documents", async () => {
    const w = await newWorkspace()
    const target = await newTask(w)
    await createLinkDocument(
      db,
      scope(w),
      { kind: 'link', target, name: 'L', url: 'https://example.com' },
      { readable: everyone },
    )
    await reserveFile(db, scope(w), fileBody(target, 5), { readable: everyone })
    await db.delete(records).where(eq(records.id, target.id))
    const [row] = await db.select({ n: count() }).from(documents).where(eq(documents.targetRecordId, target.id))
    expect(row?.n).toBe(0)
  })
})

describe('seed', () => {
  test('C65: one link and one available file per task and agenda entry, each passing the contract', async () => {
    const fresh = await createTestDb()
    const ws = (await seedWorkspaces(fresh)).a
    const [taskRecord] = await fresh
      .insert(records)
      .values({ type: 'task', organizationId: ws.organizationId })
      .returning({ id: records.id })
    await fresh
      .insert(tasks)
      .values({ id: taskRecord!.id, organizationId: ws.organizationId, title: 'T', createdByUserId: ws.ownerId })
    const [entryRecord] = await fresh
      .insert(records)
      .values({ type: 'agenda_entry', organizationId: ws.organizationId })
      .returning({ id: records.id })
    await fresh.insert(agendaEntries).values({
      id: entryRecord!.id,
      organizationId: ws.organizationId,
      organizerUserId: ws.ownerId,
      title: 'E',
      startsAt: new Date('2026-01-01T10:00:00Z'),
      endsAt: new Date('2026-01-01T11:00:00Z'),
    })
    expect(await seedDocuments(fresh)).toBe(4)

    const rows = await fresh.select().from(documents)
    expect(rows).toHaveLength(4)
    for (const target of [taskRecord!.id, entryRecord!.id]) {
      expect(
        rows
          .filter((row) => row.targetRecordId === target)
          .map((row) => row.kind)
          .sort(),
      ).toEqual(['file', 'link'])
    }
    for (const row of rows) {
      const { kind, name, url, sizeBytes, contentType } = row
      const body = kind === 'link' ? { kind, name, url } : { kind, name, sizeBytes, contentType }
      const target = { type: row.targetRecordId === taskRecord!.id ? 'task' : 'agenda_entry', id: row.targetRecordId }
      expect(documentBody.safeParse({ ...body, target }).success).toBe(true)
      expect(row.status).toBe('available')
    }
    const listed = await listDocuments(fresh, scope(ws), { type: 'task', id: taskRecord!.id }, { readable: everyone })
    if (listed === 'not-found') throw new Error('expected the list')
    for (const response of listed) expect(documentResponse.safeParse(response).success).toBe(true)
    await fresh.$client.close()
  })
})
