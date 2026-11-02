import { afterAll, beforeAll, describe, expect, mock, test } from 'bun:test'
import type { RecordAdapter } from '@tc96/records'
import { documents, members, organizations, records, tasks, users } from '@tc96/database/schemas'
import { createTestDb } from '@tc96/database/testing'
import { listActivity } from '@tc96/activity'
import { documentKey } from '@tc96/storage'
import { eq } from 'drizzle-orm'
import {
  confirmDocument,
  DOCUMENT_QUOTA_BYTES,
  MAX_OPEN_UPLOADS,
  reserveFile,
  sweepExpiredUploads,
  UPLOAD_EXPIRES_IN,
} from '../src'

// The upload sweep, the reservation cap and the overwrite bound, on PGlite with a fake storage client and a fixed
// clock: rows are written with the `createdAt` the case needs, so an expiry is decided to the millisecond.

type Db = Awaited<ReturnType<typeof createTestDb>>
let db: Db
beforeAll(async () => {
  db = await createTestDb()
})
afterAll(() => db.$client.close())

const all: RecordAdapter['readable'] = async (_db, _scope, ids) => new Set(ids)
const everyone = { readable: { task: all, agenda_entry: all } }

let counter = 0
async function newWorkspace() {
  counter += 1
  const slug = `sweep-${counter}`
  const [organization] = await db.insert(organizations).values({ name: slug, slug }).returning({ id: organizations.id })
  const ids: number[] = []
  for (const label of ['owner', 'member']) {
    const [user] = await db
      .insert(users)
      .values({ name: `${label} of ${slug}`, email: `${label}@${slug}.example.com` })
      .returning({ id: users.id })
    await db
      .insert(members)
      .values({ organizationId: organization!.id, userId: user!.id, role: label === 'owner' ? 'owner' : 'member' })
    ids.push(user!.id)
  }
  const [recordRow] = await db
    .insert(records)
    .values({ type: 'task', organizationId: organization!.id })
    .returning({ id: records.id })
  await db
    .insert(tasks)
    .values({ id: recordRow!.id, organizationId: organization!.id, title: 'T', createdByUserId: ids[0]! })
  return {
    organizationId: organization!.id,
    ownerId: ids[0]!,
    memberId: ids[1]!,
    target: { type: 'task' as const, id: recordRow!.id },
  }
}
type Workspace = Awaited<ReturnType<typeof newWorkspace>>
const scope = (w: Workspace, userId = w.ownerId) => ({ organizationId: w.organizationId, userId })

// A document row as the reserve (or a link, or a confirm) would leave it, with the creation time the case needs.
async function insertDocument(
  w: Workspace,
  values: {
    kind: 'file' | 'link'
    status: 'pending' | 'available'
    createdAt: Date
    sizeBytes?: number
    userId?: number
  },
) {
  const [record] = await db
    .insert(records)
    .values({ type: 'document', organizationId: w.organizationId })
    .returning({ id: records.id })
  await db.insert(documents).values({
    id: record!.id,
    organizationId: w.organizationId,
    targetRecordId: w.target.id,
    kind: values.kind,
    status: values.status,
    name: 'f',
    url: values.kind === 'link' ? 'https://example.com' : null,
    sizeBytes: values.kind === 'file' ? (values.sizeBytes ?? 1) : null,
    contentType: values.kind === 'file' ? 'application/pdf' : null,
    createdByUserId: values.userId ?? w.ownerId,
    confirmedAt: values.status === 'available' ? values.createdAt : null,
    createdAt: values.createdAt,
    updatedAt: values.createdAt,
  })
  return record!.id
}

const rowOf = async (id: number) => (await db.select().from(documents).where(eq(documents.id, id)))[0]

const fakeStorage = (sizes: Record<string, number> = {}, failOn: string[] = []) => {
  const deleted: string[] = []
  return {
    sizes,
    deleted,
    stat: mock(async (key: string) => (key in sizes ? { size: sizes[key]! } : null)),
    deleteObject: mock(async (key: string) => {
      if (failOn.includes(key)) throw new Error('bucket down')
      deleted.push(key)
      delete sizes[key]
    }),
  }
}

const at = new Date('2026-11-02T12:00:00.000Z')
const expiredBy = (ms: number) => new Date(at.getTime() - UPLOAD_EXPIRES_IN * 1000 - ms)
const fileBody = (w: Workspace, sizeBytes: number) =>
  ({ kind: 'file', target: w.target, name: 'a.pdf', sizeBytes, contentType: 'application/pdf' }) as const

describe('C221: the sweep', () => {
  test('removes a pending file expired 1 ms ago, object first, with no event; keeps the rest', async () => {
    const w = await newWorkspace()
    const old = await insertDocument(w, { kind: 'file', status: 'pending', createdAt: expiredBy(1) })
    const live = await insertDocument(w, { kind: 'file', status: 'pending', createdAt: expiredBy(-1) })
    const available = await insertDocument(w, { kind: 'file', status: 'available', createdAt: expiredBy(1) })
    const link = await insertDocument(w, { kind: 'link', status: 'available', createdAt: expiredBy(1) })
    // The settled available file is already past the re-stat, so the sweep leaves it alone.
    await db.update(documents).set({ updatedAt: at }).where(eq(documents.id, available))

    const fake = fakeStorage({ [documentKey(w.organizationId, available)]: 1 })
    const outcome = await sweepExpiredUploads(db, fake, at)

    expect(outcome).toEqual({ removed: 1, failed: 0 })
    expect(fake.deleted).toEqual([`org/${w.organizationId}/${old}`])
    expect(await rowOf(old)).toBeUndefined()
    for (const id of [live, available, link]) expect(await rowOf(id)).toBeDefined()
    expect(await db.select().from(records).where(eq(records.id, old))).toEqual([])
    const trail = await listActivity(db, scope(w), w.target, { readable: (ids) => Promise.resolve(new Set(ids)) })
    expect(trail).toEqual([])
  })

  test('a delete that throws keeps the row, counts it failed, and the next run takes it', async () => {
    const w = await newWorkspace()
    const id = await insertDocument(w, { kind: 'file', status: 'pending', createdAt: expiredBy(1) })
    const key = documentKey(w.organizationId, id)
    const down = fakeStorage({}, [key])
    expect(await sweepExpiredUploads(db, down, at)).toEqual({ removed: 0, failed: 1 })
    expect(await rowOf(id)).toBeDefined()
    const up = fakeStorage()
    expect(await sweepExpiredUploads(db, up, at)).toEqual({ removed: 1, failed: 0 })
    expect(await rowOf(id)).toBeUndefined()
  })

  test('only a key under the workspace prefix is ever deleted', async () => {
    const w = await newWorkspace()
    await insertDocument(w, { kind: 'file', status: 'pending', createdAt: expiredBy(1) })
    const fake = fakeStorage()
    await sweepExpiredUploads(db, fake, at)
    for (const key of [...fake.deleted, ...fake.stat.mock.calls.map(([key]) => key)]) {
      expect(key.startsWith(`org/${w.organizationId}/`)).toBe(true)
    }
  })

  test('a confirm of a swept document is not-found, and a confirm that won the lock is not swept', async () => {
    const w = await newWorkspace()
    const swept = await insertDocument(w, { kind: 'file', status: 'pending', createdAt: expiredBy(1) })
    const fake = fakeStorage({ [documentKey(w.organizationId, swept)]: 1 })
    await sweepExpiredUploads(db, fake, at)
    expect(await confirmDocument(db, scope(w), swept, fake, everyone)).toBe('not-found')

    // Confirm and sweep together: the document ends available with its object, or gone with it, never both.
    const racing = await insertDocument(w, { kind: 'file', status: 'pending', createdAt: expiredBy(1) })
    const key = documentKey(w.organizationId, racing)
    const bucket = fakeStorage({ [key]: 1 })
    const [confirmed] = await Promise.all([
      confirmDocument(db, scope(w), racing, bucket, everyone),
      sweepExpiredUploads(db, bucket, at),
    ])
    const row = await rowOf(racing)
    if (row) {
      expect(row.status).toBe('available')
      expect(key in bucket.sizes).toBe(true)
    } else {
      expect(confirmed).toBe('not-found')
      expect(key in bucket.sizes).toBe(false)
    }
  })
})

describe('C220: the reservation cap', () => {
  test('N open reservations refuse the next one before any row; N - 1 allows it; a confirm frees a slot', async () => {
    const w = await newWorkspace()
    const ids: number[] = []
    for (let i = 0; i < MAX_OPEN_UPLOADS - 1; i++) {
      const reserved = await reserveFile(db, scope(w), fileBody(w, 1), everyone)
      if (typeof reserved === 'string') throw new Error(reserved)
      ids.push(reserved.id)
    }
    const last = await reserveFile(db, scope(w), fileBody(w, 1), everyone)
    if (typeof last === 'string') throw new Error(`the Nth reserve answered ${last}`)
    ids.push(last.id)

    const before = await db.$count(documents, eq(documents.organizationId, w.organizationId))
    expect(await reserveFile(db, scope(w), fileBody(w, 1), everyone)).toBe('upload-limit')
    expect(await db.$count(documents, eq(documents.organizationId, w.organizationId))).toBe(before)

    // Another member is unaffected, and a link is never capped.
    expect(await reserveFile(db, scope(w, w.memberId), fileBody(w, 1), everyone)).toMatchObject({ status: 'pending' })

    const fake = fakeStorage({ [documentKey(w.organizationId, ids[0]!)]: 1 })
    expect(await confirmDocument(db, scope(w), ids[0]!, fake, everyone)).toMatchObject({ status: 'available' })
    expect(await reserveFile(db, scope(w), fileBody(w, 1), everyone)).toMatchObject({ status: 'pending' })
  })

  test('a reservation whose upload URL expired no longer counts', async () => {
    const w = await newWorkspace()
    for (let i = 0; i < MAX_OPEN_UPLOADS; i++) {
      await insertDocument(w, {
        kind: 'file',
        status: 'pending',
        createdAt: new Date(Date.now() - (UPLOAD_EXPIRES_IN + 5) * 1000),
      })
    }
    expect(await reserveFile(db, scope(w), fileBody(w, 1), everyone)).toMatchObject({ status: 'pending' })
  })
})

describe('C222: the overwrite bound', () => {
  test('after the upload URL expires the counted size is the stored one, and the quota sees it', async () => {
    const w = await newWorkspace()
    const reserved = await reserveFile(db, scope(w), fileBody(w, 10), everyone)
    if (typeof reserved === 'string') throw new Error(reserved)
    const key = documentKey(w.organizationId, reserved.id)
    const fake = fakeStorage({ [key]: 10 })
    expect(await confirmDocument(db, scope(w), reserved.id, fake, everyone)).toMatchObject({ sizeBytes: 10 })

    // The still-valid PUT URL overwrites the object after the confirm.
    fake.sizes[key] = DOCUMENT_QUOTA_BYTES
    const row = await rowOf(reserved.id)
    const expired = new Date(row!.createdAt.getTime() + UPLOAD_EXPIRES_IN * 1000 + 1000)

    // Before expiry the bound has nothing to do, and a reserve within the counted quota still passes.
    await sweepExpiredUploads(db, fake, row!.createdAt)
    expect((await rowOf(reserved.id))?.sizeBytes).toBe(10)
    expect(await reserveFile(db, scope(w), fileBody(w, 1024), everyone)).toMatchObject({ status: 'pending' })

    await sweepExpiredUploads(db, fake, expired)
    expect((await rowOf(reserved.id))?.sizeBytes).toBe(DOCUMENT_QUOTA_BYTES)
    expect(await reserveFile(db, scope(w, w.memberId), fileBody(w, 1), everyone)).toBe('quota-exceeded')
  })

  test('the re-stat runs once per file', async () => {
    const w = await newWorkspace()
    const id = await insertDocument(w, { kind: 'file', status: 'available', createdAt: expiredBy(1), sizeBytes: 10 })
    const fake = fakeStorage({ [documentKey(w.organizationId, id)]: 12 })
    await sweepExpiredUploads(db, fake, at)
    expect((await rowOf(id))?.sizeBytes).toBe(12)
    const calls = fake.stat.mock.calls.length
    await sweepExpiredUploads(db, fake, new Date(at.getTime() + 60_000))
    expect(fake.stat.mock.calls.length).toBe(calls)
  })
})
