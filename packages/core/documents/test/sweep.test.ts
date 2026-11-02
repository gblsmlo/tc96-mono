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
  reconcileWorkspaceObjects,
  reserveFile,
  sweepExpiredUploads,
  UPLOAD_EXPIRES_IN,
  UPLOAD_PUT_GRACE,
  UPLOAD_SETTLE_AFTER,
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
  // `LastModified` of each object: long ago unless a case sets one.
  const modified: Record<string, Date> = {}
  return {
    sizes,
    modified,
    deleted,
    stat: mock(async (key: string) => (key in sizes ? { size: sizes[key]! } : null)),
    deleteObject: mock(async (key: string) => {
      if (failOn.includes(key)) throw new Error('bucket down')
      deleted.push(key)
      delete sizes[key]
    }),
    listObjects: mock(async ({ startAfter, maxKeys = 1000 }: { startAfter?: string; maxKeys?: number } = {}) => {
      const keys = Object.keys(sizes)
        .filter((key) => startAfter === undefined || key > startAfter)
        .sort()
      const page = keys.slice(0, maxKeys)
      return {
        objects: page.map((key) => ({
          key,
          size: sizes[key]!,
          lastModified: (modified[key] ?? new Date(0)) as Date | null,
        })),
        next: keys.length > page.length ? (page.at(-1) ?? null) : null,
      }
    }),
  }
}

const at = new Date('2026-11-02T12:00:00.000Z')
// A reservation settled `ms` ago: its URL expired and the grace for a PUT still running has passed (negative: not yet).
const expiredBy = (ms: number) => new Date(at.getTime() - UPLOAD_SETTLE_AFTER * 1000 - ms)
const fileBody = (w: Workspace, sizeBytes: number) =>
  ({ kind: 'file', target: w.target, name: 'a.pdf', sizeBytes, contentType: 'application/pdf' }) as const

describe('C221: the sweep', () => {
  test('removes a pending file settled 1 ms ago (URL expiry plus the grace), object first, with no event; keeps the rest', async () => {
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
    const expired = new Date(row!.createdAt.getTime() + UPLOAD_SETTLE_AFTER * 1000 + 1000)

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

// ADR-0013 rule 4: stored bytes under `org/<id>/` never stay uncounted. A PUT that starts before the URL expires can end
// after it, so nothing is settled until the URL expired and the grace for such a PUT has passed.
describe('a PUT that outlives its URL is still counted (fixed clock)', () => {
  const createdAt = new Date('2026-11-02T08:00:00.000Z')
  const afterUrlExpiry = new Date(createdAt.getTime() + UPLOAD_EXPIRES_IN * 1000 + 1000)
  const afterGrace = new Date(createdAt.getTime() + UPLOAD_SETTLE_AFTER * 1000 + 1000)

  test('the grace is one named value: the URL expiry plus an hour', () => {
    expect(UPLOAD_PUT_GRACE).toBe(3600)
    expect(UPLOAD_SETTLE_AFTER).toBe(UPLOAD_EXPIRES_IN + UPLOAD_PUT_GRACE)
  })

  test('never confirmed: the URL expired 1 s ago, the PUT is still running: the row stays, and the object that lands is confirmed and counted', async () => {
    const w = await newWorkspace()
    const id = await insertDocument(w, { kind: 'file', status: 'pending', createdAt, sizeBytes: 10 })
    const key = documentKey(w.organizationId, id)
    const fake = fakeStorage()

    expect(await sweepExpiredUploads(db, fake, afterUrlExpiry)).toEqual({ removed: 0, failed: 0 })
    expect(fake.deleteObject).not.toHaveBeenCalled()
    expect(await rowOf(id)).toBeDefined()

    // The PUT ends after the sweep's pass.
    fake.sizes[key] = 700
    expect(await confirmDocument(db, scope(w), id, fake, everyone)).toMatchObject({
      status: 'available',
      sizeBytes: 700,
    })
    expect(await reserveFile(db, scope(w, w.memberId), fileBody(w, DOCUMENT_QUOTA_BYTES - 699), everyone)).toBe(
      'quota-exceeded',
    )
  })

  test('never confirmed, a PUT that ends after the sweep removed the reservation: the reconcile deletes the object that has no row', async () => {
    const w = await newWorkspace()
    const id = await insertDocument(w, { kind: 'file', status: 'pending', createdAt })
    const key = documentKey(w.organizationId, id)
    const fake = fakeStorage()
    expect(await sweepExpiredUploads(db, fake, afterGrace)).toEqual({ removed: 1, failed: 0 })

    fake.sizes[key] = 700
    expect(await reconcileWorkspaceObjects(db, fake)).toEqual({
      deleted: 1,
      corrected: 0,
      skipped: 0,
      failed: 0,
      next: null,
    })
    expect(key in fake.sizes).toBe(false)
  })

  test('confirmed small, the overwrite runs mid-pass: no re-stat before the grace, and the later re-stat counts the overwrite', async () => {
    const w = await newWorkspace()
    const id = await insertDocument(w, { kind: 'file', status: 'available', createdAt, sizeBytes: 10 })
    const key = documentKey(w.organizationId, id)
    const fake = fakeStorage({ [key]: 10 })

    await sweepExpiredUploads(db, fake, afterUrlExpiry)
    expect(fake.stat).not.toHaveBeenCalled()

    fake.sizes[key] = DOCUMENT_QUOTA_BYTES
    await sweepExpiredUploads(db, fake, afterGrace)
    expect((await rowOf(id))?.sizeBytes).toBe(DOCUMENT_QUOTA_BYTES)
  })

  test('an overwrite that lands after the re-stat (a PUT longer than the grace) is counted by the reconcile, read fresh', async () => {
    const w = await newWorkspace()
    const id = await insertDocument(w, { kind: 'file', status: 'available', createdAt, sizeBytes: 10 })
    const key = documentKey(w.organizationId, id)
    const fake = fakeStorage({ [key]: 10 })
    await sweepExpiredUploads(db, fake, afterGrace)

    fake.sizes[key] = 5000
    expect(await reconcileWorkspaceObjects(db, fake)).toMatchObject({ deleted: 0, corrected: 1, failed: 0 })
    expect((await rowOf(id))?.sizeBytes).toBe(5000)

    // A listing that predates a confirm shows a stale size: the fresh stat decides, so the row is not lowered.
    fake.listObjects.mockImplementationOnce(async () => ({
      objects: [{ key, size: 1, lastModified: new Date(0) }],
      next: null,
    }))
    expect(await reconcileWorkspaceObjects(db, fake)).toMatchObject({ corrected: 0 })
    expect((await rowOf(id))?.sizeBytes).toBe(5000)
  })
})

describe('the reconcile of the workspace prefix', () => {
  test('keeps what a row owns, deletes what none does, and only keys under org/', async () => {
    const w = await newWorkspace()
    const other = await newWorkspace()
    const pending = await insertDocument(w, { kind: 'file', status: 'pending', createdAt: new Date() })
    const settled = await insertDocument(w, { kind: 'file', status: 'available', createdAt: new Date(), sizeBytes: 3 })
    const foreignId = await insertDocument(other, { kind: 'file', status: 'pending', createdAt: new Date() })
    const keep = [documentKey(w.organizationId, pending), documentKey(w.organizationId, settled)]
    // A row of another workspace is no owner: the key names this workspace and that document id.
    const stray = [documentKey(w.organizationId, foreignId), documentKey(w.organizationId, 2147483000)]
    const fake = fakeStorage({ [keep[0]!]: 1, [keep[1]!]: 3, [stray[0]!]: 9, [stray[1]!]: 9 })

    const outcome = await reconcileWorkspaceObjects(db, fake)
    expect(outcome).toEqual({ deleted: 2, corrected: 0, skipped: 0, failed: 0, next: null })
    expect(Object.keys(fake.sizes).sort()).toEqual([...keep].sort())
    for (const key of fake.deleted) expect(key.startsWith(`org/${w.organizationId}/`)).toBe(true)
  })

  describe('the guard on an object with no row (fixed clock)', () => {
    const now = new Date('2026-11-02T12:00:00.000Z')
    const old = new Date(now.getTime() - UPLOAD_SETTLE_AFTER * 1000 - 1000)
    const fresh = new Date(now.getTime() - UPLOAD_SETTLE_AFTER * 1000 + 1000)

    test('an object under a workspace this database does not know is kept', async () => {
      const unknown = documentKey(2147480000, 5)
      const fake = fakeStorage({ [unknown]: 9 })
      fake.modified[unknown] = old
      expect(await reconcileWorkspaceObjects(db, fake, null, now)).toEqual({
        deleted: 0,
        corrected: 0,
        skipped: 1,
        failed: 0,
        next: null,
      })
      expect(unknown in fake.sizes).toBe(true)
      expect(fake.deleteObject).not.toHaveBeenCalled()
    })

    test('a fresh object with no row is kept, and one with no LastModified too', async () => {
      const w = await newWorkspace()
      const young = documentKey(w.organizationId, 2147483001)
      const undated = documentKey(w.organizationId, 2147483002)
      const fake = fakeStorage({ [young]: 1, [undated]: 1 })
      fake.modified[young] = fresh
      fake.listObjects.mockImplementationOnce(async () => ({
        objects: [
          { key: young, size: 1, lastModified: fresh },
          { key: undated, size: 1, lastModified: null },
        ],
        next: null,
      }))
      expect(await reconcileWorkspaceObjects(db, fake, null, now)).toMatchObject({ deleted: 0, skipped: 2 })
      expect(fake.deleteObject).not.toHaveBeenCalled()
    })

    test('an old object with no row under a known workspace is deleted', async () => {
      const w = await newWorkspace()
      const orphan = documentKey(w.organizationId, 2147483003)
      const fake = fakeStorage({ [orphan]: 1 })
      fake.modified[orphan] = old
      expect(await reconcileWorkspaceObjects(db, fake, null, now)).toMatchObject({ deleted: 1, skipped: 0 })
      expect(fake.deleted).toEqual([orphan])
    })
  })

  test('a delete that throws counts failed and the next run takes it; the cursor resumes after a key', async () => {
    const w = await newWorkspace()
    const first = documentKey(w.organizationId, 2147483001)
    const second = documentKey(w.organizationId, 2147483002)
    const down = fakeStorage({ [first]: 1, [second]: 1 }, [first])
    expect(await reconcileWorkspaceObjects(db, down)).toMatchObject({ deleted: 1, failed: 1 })
    const up = fakeStorage({ [first]: 1, [second]: 1 })
    // Resuming after `first` reads only what follows it.
    expect(await reconcileWorkspaceObjects(db, up, first)).toMatchObject({ deleted: 1, failed: 0 })
    expect(Object.keys(up.sizes)).toEqual([first])
  })
})

describe('the sweep holds no lock across the bucket (ADR-0003)', () => {
  test('a reserve in the same workspace completes while the sweep waits on the bucket', async () => {
    const w = await newWorkspace()
    const id = await insertDocument(w, { kind: 'file', status: 'pending', createdAt: expiredBy(1) })
    const fake = fakeStorage({ [documentKey(w.organizationId, id)]: 1 })
    let reserved: Awaited<ReturnType<typeof reserveFile>> | undefined
    fake.deleteObject.mockImplementation(async (key: string) => {
      // On one PGlite connection a lock held across this call would make the reserve wait for the sweep forever.
      reserved = await reserveFile(db, scope(w, w.memberId), fileBody(w, 1), everyone)
      fake.deleted.push(key)
      delete fake.sizes[key]
    })
    expect(await sweepExpiredUploads(db, fake, at)).toEqual({ removed: 1, failed: 0 })
    expect(reserved).toMatchObject({ status: 'pending' })
  })

  test('a confirm that arrives while the sweep waits on the bucket is not-found, and the row is then removed', async () => {
    const w = await newWorkspace()
    const id = await insertDocument(w, { kind: 'file', status: 'pending', createdAt: expiredBy(1) })
    const key = documentKey(w.organizationId, id)
    const fake = fakeStorage({ [key]: 1 })
    let confirmed: Awaited<ReturnType<typeof confirmDocument>> | undefined
    fake.deleteObject.mockImplementation(async (deleting: string) => {
      confirmed = await confirmDocument(db, scope(w), id, fake, everyone)
      fake.deleted.push(deleting)
      delete fake.sizes[deleting]
    })
    expect(await sweepExpiredUploads(db, fake, at)).toEqual({ removed: 1, failed: 0 })
    expect(confirmed).toBe('not-found')
    expect(await rowOf(id)).toBeUndefined()
    expect(key in fake.sizes).toBe(false)
  })

  test('a confirm that came first wins: the sweep leaves the row and the object', async () => {
    const w = await newWorkspace()
    const id = await insertDocument(w, { kind: 'file', status: 'pending', createdAt: expiredBy(1) })
    const key = documentKey(w.organizationId, id)
    const fake = fakeStorage({ [key]: 7 })
    expect(await confirmDocument(db, scope(w), id, fake, everyone)).toMatchObject({ status: 'available' })
    expect(await sweepExpiredUploads(db, fake, at)).toEqual({ removed: 0, failed: 0 })
    expect(fake.deleteObject).not.toHaveBeenCalled()
    expect(await rowOf(id)).toMatchObject({ status: 'available', sizeBytes: 7 })
    expect(key in fake.sizes).toBe(true)
  })

  test('a failed delete leaves the row marked: a confirm of it is not-found, and the next run removes it', async () => {
    const w = await newWorkspace()
    const id = await insertDocument(w, { kind: 'file', status: 'pending', createdAt: expiredBy(1) })
    const key = documentKey(w.organizationId, id)
    const down = fakeStorage({ [key]: 1 }, [key])
    expect(await sweepExpiredUploads(db, down, at)).toEqual({ removed: 0, failed: 1 })
    expect(await confirmDocument(db, scope(w), id, down, everyone)).toBe('not-found')
    const up = fakeStorage({ [key]: 1 })
    expect(await sweepExpiredUploads(db, up, at)).toEqual({ removed: 1, failed: 0 })
  })
})

describe('a reservation within the grace is not swept (C221)', () => {
  test('expired by the URL but inside the grace: kept, no delete', async () => {
    const w = await newWorkspace()
    const id = await insertDocument(w, {
      kind: 'file',
      status: 'pending',
      createdAt: new Date(at.getTime() - (UPLOAD_EXPIRES_IN + 1) * 1000),
    })
    const fake = fakeStorage()
    expect(await sweepExpiredUploads(db, fake, at)).toEqual({ removed: 0, failed: 0 })
    expect(fake.deleteObject).not.toHaveBeenCalled()
    expect(await rowOf(id)).toBeDefined()
  })
})
