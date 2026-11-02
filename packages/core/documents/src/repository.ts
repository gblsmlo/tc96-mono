import { recordActivity } from '@tc96/activity'
import type { Database } from '@tc96/database'
import { documents, organizations, records, users } from '@tc96/database/schemas'
import { createRecord, deleteRecord, type RecordAdapter, type RecordRef, type Scope } from '@tc96/records'
import { DOCUMENT_RECORD_TYPE, DOCUMENT_TARGET_TYPES } from '@tc96/records/contract/query'
import { documentKey, parseDocumentKey, type StorageClient } from '@tc96/storage'
import { and, asc, eq, gt, inArray, lte, or, sql } from 'drizzle-orm'
import { alias } from 'drizzle-orm/pg-core'
import {
  DOCUMENT_QUOTA_BYTES,
  MAX_OPEN_UPLOADS,
  UPLOAD_EXPIRES_IN,
  UPLOAD_SETTLE_AFTER,
  type CreateLinkInput,
  type DocumentResponse,
  type ReserveFileInput,
} from './contract'

// Documents attached to tasks and agenda entries (ADR-0002, ADR-0003). A document is a record: its row and its
// `records` row are written in one transaction. Read access follows the target through its adapter: the caller passes
// the `readable` of each target type, and the document's own target type picks which one runs, so a document of a
// `restricted` task is as hidden as the task. Every query carries the workspace of the scope (ADR-0001 §3); another
// workspace's row is `'not-found'`.

type Readable = RecordAdapter['readable']
type TargetType = (typeof DOCUMENT_TARGET_TYPES)[number]
export type ReadableOptions = { readable: Record<TargetType, Readable> }

const isTargetType = (type: string): type is TargetType => (DOCUMENT_TARGET_TYPES as readonly string[]).includes(type)

// Whether the caller may read one record of a target type, by that type's `readable`.
async function canRead(db: Database, scope: Scope, type: string, id: number, { readable }: ReadableOptions) {
  if (!isTargetType(type)) return false
  return (await readable[type](db, scope, [id])).has(id)
}

const target = alias(records, 'target')

const columns = {
  id: documents.id,
  kind: documents.kind,
  status: documents.status,
  name: documents.name,
  url: documents.url,
  sizeBytes: documents.sizeBytes,
  contentType: documents.contentType,
  confirmedAt: documents.confirmedAt,
  createdAt: documents.createdAt,
  createdById: documents.createdByUserId,
  createdByName: users.name,
  targetId: documents.targetRecordId,
  targetType: target.type,
}

type Row = {
  id: number
  kind: DocumentResponse['kind']
  status: DocumentResponse['status']
  name: string
  url: string | null
  sizeBytes: number | null
  contentType: string | null
  confirmedAt: Date | null
  createdAt: Date
  createdById: number
  createdByName: string
  targetId: number
  targetType: DocumentResponse['target']['type']
}

const toResponse = (row: Row): DocumentResponse => ({
  id: row.id,
  kind: row.kind,
  status: row.status,
  name: row.name,
  url: row.url,
  sizeBytes: row.sizeBytes,
  contentType: row.contentType,
  confirmedAt: row.confirmedAt,
  createdAt: row.createdAt,
  target: { type: row.targetType, id: row.targetId },
  createdBy: { id: row.createdById, name: row.createdByName },
})

// One document of the caller's workspace, with its target and its creator.
async function load(db: Database, scope: Scope, id: number): Promise<Row | undefined> {
  const [row] = await db
    .select(columns)
    .from(documents)
    .innerJoin(users, eq(users.id, documents.createdByUserId))
    .innerJoin(
      target,
      and(eq(target.id, documents.targetRecordId), eq(target.organizationId, documents.organizationId)),
    )
    .where(and(eq(documents.id, id), eq(documents.organizationId, scope.organizationId)))
  return row
}

// A target the caller may attach to or read from: a record of a target type in the caller's workspace that the
// type's adapter lets the caller read.
async function targetReadable(db: Database, scope: Scope, ref: RecordRef, options: ReadableOptions) {
  if (!isTargetType(ref.type)) return false
  const [found] = await db
    .select({ id: records.id })
    .from(records)
    .where(and(eq(records.id, ref.id), eq(records.type, ref.type), eq(records.organizationId, scope.organizationId)))
  if (!found) return false
  return canRead(db, scope, ref.type, ref.id, options)
}

// Stored bytes of the available files of every member of the workspace, archived included. Pending files and
// links are out (AC-36).
async function storedBytes(db: Database, organizationId: number): Promise<number> {
  const [row] = await db
    .select({ total: sql<number>`coalesce(sum(${documents.sizeBytes}), 0)::float8` })
    .from(documents)
    .where(
      and(eq(documents.organizationId, organizationId), eq(documents.kind, 'file'), eq(documents.status, 'available')),
    )
  return row?.total ?? 0
}

// Serializes the writes that count the workspace's documents (the quota, the reservation cap, the sweep against a
// confirm): the workspace's row is the lock, held until the transaction ends.
async function lockWorkspace(tx: Database, organizationId: number) {
  await tx
    .select({ id: organizations.id })
    .from(organizations)
    .where(eq(organizations.id, organizationId))
    .for('update')
}

// The `pending` file reservations a member holds whose upload URL is still valid at `at`. The URL is signed a moment
// after the row is written, so it outlives `createdAt + UPLOAD_EXPIRES_IN` by that moment and by clock skew: this count
// is a rate limit on reservations, where that moment changes nothing. Nothing that deletes or settles reads this
// expiry; the sweep waits `UPLOAD_SETTLE_AFTER`, whose grace dwarfs both.
async function openUploads(db: Database, scope: Scope, at: Date): Promise<number> {
  return db.$count(
    documents,
    and(
      eq(documents.organizationId, scope.organizationId),
      eq(documents.createdByUserId, scope.userId),
      eq(documents.kind, 'file'),
      eq(documents.status, 'pending'),
      gt(documents.createdAt, new Date(at.getTime() - UPLOAD_EXPIRES_IN * 1000)),
    ),
  )
}

async function insertDocument(
  db: Database,
  scope: Scope,
  ref: RecordRef,
  values: Pick<
    typeof documents.$inferInsert,
    'kind' | 'status' | 'name' | 'url' | 'sizeBytes' | 'contentType' | 'confirmedAt'
  >,
): Promise<number> {
  return db.transaction(async (tx) => {
    const id = await createRecord(tx, scope, DOCUMENT_RECORD_TYPE)
    await tx.insert(documents).values({
      ...values,
      id,
      organizationId: scope.organizationId,
      targetRecordId: ref.id,
      createdByUserId: scope.userId,
    })
    if (values.status === 'available') {
      await recordActivity(tx, scope, { record: ref, action: 'document_attached', documentName: values.name })
    }
    return id
  })
}

async function responseOf(db: Database, scope: Scope, id: number): Promise<DocumentResponse> {
  const row = await load(db, scope, id)
  if (!row) throw new Error('documents: the row just written is gone')
  return toResponse(row)
}

// Reserves a file: a `pending` row, no event, no storage call (the route signs the upload URL with `documentKey`).
// A member holds at most `MAX_OPEN_UPLOADS` reservations whose URL is still valid; the count and the insert run under
// the workspace lock, so concurrent reserves cannot pass the cap, and the cap answers before any row is written. The
// declared size is checked against what is stored now, so an upload that cannot fit is refused early; the confirm
// checks again on the stored size.
export async function reserveFile(
  db: Database,
  scope: Scope,
  body: ReserveFileInput,
  options: ReadableOptions,
): Promise<DocumentResponse | 'target-not-found' | 'quota-exceeded' | 'upload-limit'> {
  // The route parses the body; a caller that skips it must not reach the quota arithmetic with a size that lowers it.
  if (!Number.isFinite(body.sizeBytes) || body.sizeBytes < 0) throw new RangeError('documents: sizeBytes must be >= 0')
  if (!(await targetReadable(db, scope, body.target, options))) return 'target-not-found'
  const outcome = await db.transaction(async (tx) => {
    await lockWorkspace(tx, scope.organizationId)
    if ((await openUploads(tx, scope, new Date())) >= MAX_OPEN_UPLOADS) return 'upload-limit' as const
    if ((await storedBytes(tx, scope.organizationId)) + body.sizeBytes > DOCUMENT_QUOTA_BYTES) {
      return 'quota-exceeded' as const
    }
    return insertDocument(tx, scope, body.target, {
      kind: 'file',
      status: 'pending',
      name: body.name,
      url: null,
      sizeBytes: body.sizeBytes,
      contentType: body.contentType,
      confirmedAt: null,
    })
  })
  if (typeof outcome === 'string') return outcome
  return responseOf(db, scope, outcome)
}

// A link needs no storage: it is `available` on creation and writes its event at once (AC-35, AC-61).
export async function createLinkDocument(
  db: Database,
  scope: Scope,
  body: CreateLinkInput,
  options: ReadableOptions,
): Promise<DocumentResponse | 'target-not-found'> {
  if (!(await targetReadable(db, scope, body.target, options))) return 'target-not-found'
  const id = await insertDocument(db, scope, body.target, {
    kind: 'link',
    status: 'available',
    name: body.name,
    url: body.url,
    sizeBytes: null,
    contentType: null,
    confirmedAt: new Date(),
  })
  return responseOf(db, scope, id)
}

// Confirms an upload on what the bucket holds, not on what the client says (ADR-0003). Only the member who reserved
// it may confirm; to anyone else the document is not there. The workspace's row is locked while the quota is checked
// and the row flips, so two confirms never pass the quota together. An object over the quota is deleted and the row
// stays `pending`. A creator who can no longer read the target gets `'not-found'` and no event.
export async function confirmDocument(
  db: Database,
  scope: Scope,
  id: number,
  storage: Pick<StorageClient, 'stat' | 'deleteObject'>,
  options: ReadableOptions,
): Promise<DocumentResponse | 'not-found' | 'already-available' | 'upload-missing' | 'quota-exceeded'> {
  const row = await load(db, scope, id)
  if (!row || row.createdById !== scope.userId) return 'not-found'
  if (!(await canRead(db, scope, row.targetType, row.targetId, options))) return 'not-found'
  if (row.status === 'available') return 'already-available'

  const key = documentKey(scope.organizationId, id)
  const stored = await storage.stat(key)
  if (!stored) return 'upload-missing'

  const outcome = await db.transaction(async (tx) => {
    await lockWorkspace(tx, scope.organizationId)
    const [current] = await tx
      .select({ status: documents.status, sweepStartedAt: documents.sweepStartedAt })
      .from(documents)
      .where(and(eq(documents.id, id), eq(documents.organizationId, scope.organizationId)))
    if (!current) return 'not-found' as const
    if (current.status === 'available') return 'already-available' as const
    // The sweep took it for removal and may already have deleted its object: it is gone, so a confirm never wins after it.
    if (current.sweepStartedAt !== null) return 'not-found' as const
    if ((await storedBytes(tx, scope.organizationId)) + stored.size > DOCUMENT_QUOTA_BYTES) {
      return 'quota-exceeded' as const
    }
    await tx
      .update(documents)
      .set({ status: 'available', confirmedAt: new Date(), sizeBytes: stored.size })
      .where(and(eq(documents.id, id), eq(documents.organizationId, scope.organizationId)))
    await recordActivity(tx, scope, {
      record: { type: row.targetType, id: row.targetId },
      action: 'document_attached',
      documentName: row.name,
    })
    return 'confirmed' as const
  })

  if (outcome === 'quota-exceeded') {
    await storage.deleteObject(key)
    return outcome
  }
  if (outcome !== 'confirmed') return outcome
  return responseOf(db, scope, id)
}

// The stored file and where it lives, for the route to sign. A link has no stored object, a pending file has none
// yet, and a file of a target the caller cannot read is not there.
export async function getDownloadable(
  db: Database,
  scope: Scope,
  id: number,
  options: ReadableOptions,
): Promise<{ document: DocumentResponse; key: string } | 'not-found'> {
  const row = await load(db, scope, id)
  if (!row || row.kind !== 'file' || row.status !== 'available') return 'not-found'
  if (!(await canRead(db, scope, row.targetType, row.targetId, options))) return 'not-found'
  return { document: toResponse(row), key: documentKey(scope.organizationId, id) }
}

// Removes a document, by the member who attached it only (AC-63). Read and authorize first: a document the caller
// cannot read is `'not-found'`, one they read but did not attach is `'forbidden'`. A file's stored object goes first,
// with no transaction or lock held across the call to the bucket (ADR-0003); `deleteObject` is idempotent, so when
// the commit fails afterwards the row stays listed and a repeat of the call completes it. Only then one short
// transaction writes the `document_removed` event on the target's trail and deletes the record, which cascades to the
// row (ADR-0002 rules 2 and 6). A link has no object, so it needs no storage.
export async function removeDocument(
  db: Database,
  scope: Scope,
  id: number,
  { readable, storage }: ReadableOptions & { storage: Pick<StorageClient, 'deleteObject'> | null },
): Promise<true | 'not-found' | 'forbidden' | 'storage-unavailable' | 'storage-failed'> {
  const row = await load(db, scope, id)
  if (!row) return 'not-found'
  if (!(await canRead(db, scope, row.targetType, row.targetId, { readable }))) return 'not-found'
  // A pending file is the uploader's alone (AC-13): to anyone else it is not there, as in the list and the download.
  if (row.status === 'pending' && row.createdById !== scope.userId) return 'not-found'
  if (row.createdById !== scope.userId) return 'forbidden'

  if (row.kind === 'file') {
    if (!storage) return 'storage-unavailable'
    try {
      await storage.deleteObject(documentKey(scope.organizationId, id))
    } catch {
      return 'storage-failed'
    }
  }

  return db.transaction(async (tx) => {
    // Delete first: a concurrent removal that won leaves no row, and the event is written only when this call deleted
    // one, so one removal, one event. The competing delete waits on the row lock and then finds nothing.
    if ((await deleteRecord(tx, scope, { type: DOCUMENT_RECORD_TYPE, id })) === 'not-found') return 'not-found' as const
    await recordActivity(tx, scope, {
      record: { type: row.targetType, id: row.targetId },
      action: 'document_removed',
      documentName: row.name,
    })
    return true as const
  })
}

// The documents of one record, oldest first. A pending file shows only to who reserved it (flagged by its status);
// a target the caller cannot read, or of another workspace, is `'not-found'`.
export async function listDocuments(
  db: Database,
  scope: Scope,
  ref: RecordRef,
  options: ReadableOptions,
): Promise<DocumentResponse[] | 'not-found'> {
  if (!(await targetReadable(db, scope, ref, options))) return 'not-found'
  const rows = await db
    .select(columns)
    .from(documents)
    .innerJoin(users, eq(users.id, documents.createdByUserId))
    .innerJoin(
      target,
      and(eq(target.id, documents.targetRecordId), eq(target.organizationId, documents.organizationId)),
    )
    .where(
      and(
        eq(documents.organizationId, scope.organizationId),
        eq(documents.targetRecordId, ref.id),
        or(eq(documents.status, 'available'), eq(documents.createdByUserId, scope.userId)),
      ),
    )
    .orderBy(asc(documents.createdAt), asc(documents.id))
  return rows.map(toResponse)
}

// How many rows one sweep run takes of each kind of work, so a run is bounded; the next run takes the rest.
const SWEEP_BATCH = 100

// The api's cleanup of uploads nobody finished or settled (ADR-0003, Q14 and Q19, ADR-0013 rule 4), run on an interval
// while storage is configured. A reservation is acted on only `UPLOAD_SETTLE_AFTER` after it was created, that is
// once its URL expired and the longest PUT it could have started has had time to end (`UPLOAD_PUT_GRACE`); before
// that its object may still be landing, and neither pass could count it.
//
// 1. A `pending` file past that time is removed: marked under the workspace lock (a confirm refuses a marked row, so
//    the two never both succeed), then its stored object, then its row (and the record, which cascades), with no
//    activity event, since a pending file never wrote one (AC-61). No lock and no connection is held across the call
//    to the bucket (ADR-0003). A failed delete keeps the row, still marked, for the next run.
// 2. An `available` file confirmed before that time is stat-ed once after it, and the stored size replaces the counted
//    one: an overwrite through the PUT URL cannot leave a larger object than the quota counts. `updatedAt` is the
//    mark: a file confirmed before the settle time has `updatedAt` at or before it; the re-stat moves it to `at`, so
//    it runs once. A confirm after it already stat-ed an object that can no longer change.
export async function sweepExpiredUploads(
  db: Database,
  storage: Pick<StorageClient, 'stat' | 'deleteObject'>,
  at: Date,
): Promise<{ removed: number; failed: number }> {
  const cutoff = new Date(at.getTime() - UPLOAD_SETTLE_AFTER * 1000)
  let removed = 0
  let failed = 0

  const expired = await db
    .select({ id: documents.id, organizationId: documents.organizationId, userId: documents.createdByUserId })
    .from(documents)
    .where(and(eq(documents.kind, 'file'), eq(documents.status, 'pending'), lte(documents.createdAt, cutoff)))
    .orderBy(asc(documents.createdAt), asc(documents.id))
    .limit(SWEEP_BATCH)

  for (const row of expired) {
    try {
      // Mark under the lock and commit: a confirm that won the lock flipped it and a removal that won deleted it, so
      // the update finds nothing and the row is not ours.
      const marked = await db.transaction(async (tx) => {
        await lockWorkspace(tx, row.organizationId)
        const taken = await tx
          .update(documents)
          .set({ sweepStartedAt: at })
          .where(
            and(
              eq(documents.id, row.id),
              eq(documents.organizationId, row.organizationId),
              eq(documents.status, 'pending'),
              lte(documents.createdAt, cutoff),
            ),
          )
          .returning({ id: documents.id })
        return taken.length > 0
      })
      if (!marked) continue
      try {
        await storage.deleteObject(documentKey(row.organizationId, row.id))
      } catch {
        failed++
        continue
      }
      // The object is gone and the row is marked, so nothing can confirm it: one statement removes it. A removal by its
      // uploader that got there first leaves nothing to delete, and it is theirs to count.
      const deleted = await deleteRecord(
        db,
        { organizationId: row.organizationId, userId: row.userId },
        { type: DOCUMENT_RECORD_TYPE, id: row.id },
      )
      if (deleted === true) removed++
    } catch {
      failed++
    }
  }

  const expiresAt = sql`${documents.createdAt} + make_interval(secs => ${UPLOAD_SETTLE_AFTER}::float8)`
  const unsettled = await db
    .select({ id: documents.id, organizationId: documents.organizationId })
    .from(documents)
    .where(
      and(
        eq(documents.kind, 'file'),
        eq(documents.status, 'available'),
        lte(documents.createdAt, cutoff),
        sql`${documents.updatedAt} <= ${expiresAt}`,
      ),
    )
    .orderBy(asc(documents.createdAt), asc(documents.id))
    .limit(SWEEP_BATCH)

  for (const row of unsettled) {
    try {
      const stored = await storage.stat(documentKey(row.organizationId, row.id))
      await db
        .update(documents)
        .set({ ...(stored ? { sizeBytes: stored.size } : {}), updatedAt: at })
        .where(
          and(
            eq(documents.id, row.id),
            eq(documents.organizationId, row.organizationId),
            eq(documents.status, 'available'),
          ),
        )
    } catch {
      failed++
    }
  }

  return { removed, failed }
}

// How many objects one reconcile run reads of the bucket.
const RECONCILE_PAGE = 500

// Reconciles the bucket's `org/` prefix against the rows (ADR-0013 rule 4), one page of keys at a time: the bytes
// stored under a workspace are the bytes its rows count, whenever a PUT landed.
//
// - An object with no row (a PUT that outlived the grace, after the sweep removed its reservation, or an object whose
//   removal failed half way) is deleted, but only when this database can vouch for it: the key is canonical, its
//   workspace exists here and its `LastModified` is older than `UPLOAD_SETTLE_AFTER`. Anything else is skipped and
//   counted, so an api on a fresh or restored database, or holding another environment's bucket credentials, deletes
//   nothing it cannot prove is its own orphan.
// - An `available` file whose stored size differs from the counted one (an overwrite through a PUT URL, however late)
//   takes the stored size, read again with `stat` so a listing that predates a confirm never lowers it.
// - An object of a `pending` file stays: its confirm or its sweep decides.
//
// `startAfter` is the `next` a previous run returned; `next: null` means the prefix was read to its end, and the caller
// starts again from the beginning on its next run.
export async function reconcileWorkspaceObjects(
  db: Database,
  storage: Pick<StorageClient, 'listObjects' | 'stat' | 'deleteObject'>,
  startAfter?: string | null,
  at: Date = new Date(),
): Promise<{ deleted: number; corrected: number; skipped: number; failed: number; next: string | null }> {
  const page = await storage.listObjects({ maxKeys: RECONCILE_PAGE, ...(startAfter ? { startAfter } : {}) })
  const named = page.objects.flatMap((object) => {
    const parsed = parseDocumentKey(object.key)
    return parsed ? [{ ...object, ...parsed }] : []
  })
  let deleted = 0
  let corrected = 0
  let skipped = 0
  let failed = 0
  if (named.length === 0) return { deleted, corrected, skipped, failed, next: page.next }
  const settledBefore = at.getTime() - UPLOAD_SETTLE_AFTER * 1000

  // Read after the listing: an object listed had its row written first, so a row missing now was deleted.
  const rows = await db
    .select({
      id: documents.id,
      organizationId: documents.organizationId,
      kind: documents.kind,
      status: documents.status,
      sizeBytes: documents.sizeBytes,
    })
    .from(documents)
    .where(
      inArray(
        documents.id,
        named.map((object) => object.documentId),
      ),
    )
  const rowOf = new Map(rows.map((row) => [`${row.organizationId}/${row.id}`, row]))
  const known = await db
    .select({ id: organizations.id })
    .from(organizations)
    .where(
      inArray(
        organizations.id,
        named.map((object) => object.organizationId),
      ),
    )
  const workspaces = new Set(known.map((organization) => organization.id))

  for (const object of named) {
    try {
      const row = rowOf.get(`${object.organizationId}/${object.documentId}`)
      if (!row) {
        const settled = object.lastModified !== null && object.lastModified.getTime() < settledBefore
        if (!workspaces.has(object.organizationId) || !settled) {
          skipped++
          continue
        }
        await storage.deleteObject(object.key)
        deleted++
        continue
      }
      if (row.kind !== 'file' || row.status !== 'available' || row.sizeBytes === object.size) continue
      const stored = await storage.stat(object.key)
      if (!stored || stored.size === row.sizeBytes) continue
      const updated = await db
        .update(documents)
        .set({ sizeBytes: stored.size })
        .where(
          and(
            eq(documents.id, object.documentId),
            eq(documents.organizationId, object.organizationId),
            eq(documents.status, 'available'),
          ),
        )
        .returning({ id: documents.id })
      if (updated.length > 0) corrected++
    } catch {
      failed++
    }
  }
  return { deleted, corrected, skipped, failed, next: page.next }
}

// What the cross-cutting packages ask of a document. A document is as readable as its target, which only the target
// type's adapter knows, so the composition root builds this one from them: a document is listed and named only when
// its target is readable by the caller, and a pending file only to who reserved it (as `listDocuments` does).
export function createDocumentAdapter(targets: Record<TargetType, RecordAdapter>): RecordAdapter {
  async function visible(db: Database, scope: Scope, ids: number[]) {
    if (ids.length === 0) return []
    const rows = await db
      .select({ id: documents.id, name: documents.name, targetId: documents.targetRecordId, targetType: target.type })
      .from(documents)
      .innerJoin(
        target,
        and(eq(target.id, documents.targetRecordId), eq(target.organizationId, documents.organizationId)),
      )
      .where(
        and(
          eq(documents.organizationId, scope.organizationId),
          inArray(documents.id, ids),
          or(eq(documents.status, 'available'), eq(documents.createdByUserId, scope.userId)),
        ),
      )
    const kept: typeof rows = []
    for (const type of DOCUMENT_TARGET_TYPES) {
      const ofType = rows.filter((row) => row.targetType === type)
      if (ofType.length === 0) continue
      const allowed = await targets[type].readable(db, scope, [...new Set(ofType.map((row) => row.targetId))])
      kept.push(...ofType.filter((row) => allowed.has(row.targetId)))
    }
    return kept
  }
  return {
    async titles(db, scope, ids) {
      return new Map((await visible(db, scope, ids)).map((row) => [row.id, row.name]))
    },
    async readable(db, scope, ids) {
      return new Set((await visible(db, scope, ids)).map((row) => row.id))
    },
  }
}
