import { afterAll, beforeAll, describe, expect, mock, test } from 'bun:test'
import { listActivity } from '@tc96/activity'
import type { Database } from '@tc96/database'
import { documents, members, organizations, records, tasks, users } from '@tc96/database/schemas'
import { createPostgresTestDb } from '@tc96/database/testing'
import { and, eq, inArray } from 'drizzle-orm'
import { confirmDocument, DOCUMENT_QUOTA_BYTES, MAX_OPEN_UPLOADS, removeDocument, reserveFile } from '../src'

// The workspace lock on a real PostgreSQL through Bun SQL (several connections): PGlite has one, so it serializes
// and cannot show the race. `bun run test:pg` sets the URL; without it the file is skipped.

const url = process.env.TEST_POSTGRES_URL

describe.skipIf(!url)('documents on PostgreSQL (Bun SQL)', () => {
  let db: Database
  let drop: () => Promise<void>
  beforeAll(async () => {
    ;({ db, drop } = await createPostgresTestDb(url as string))
  })
  afterAll(() => drop())

  test('C180: concurrent confirms that each fit alone never pass the quota together', async () => {
    const [organization] = await db.insert(organizations).values({ name: 'W', slug: 'w' }).returning()
    const people = await db
      .insert(users)
      .values(Array.from({ length: 6 }, (_, i) => ({ name: `U${i}`, email: `u${i}@example.com` })))
      .returning()
    if (!organization) throw new Error('setup')
    await db
      .insert(members)
      .values(people.map((user) => ({ organizationId: organization.id, userId: user.id, role: 'member' as const })))
    const [holder, ...uploaders] = people as [(typeof people)[0], ...typeof people]
    const [targetRecord] = await db
      .insert(records)
      .values({ type: 'task', organizationId: organization.id })
      .returning({ id: records.id })
    if (!targetRecord) throw new Error('setup')
    await db
      .insert(tasks)
      .values({ id: targetRecord.id, organizationId: organization.id, title: 'T', createdByUserId: holder.id })
    const [stored] = await db
      .insert(records)
      .values({ type: 'document', organizationId: organization.id })
      .returning({ id: records.id })
    // one file holds the quota minus 10 bytes
    await db.insert(documents).values({
      id: stored!.id,
      organizationId: organization.id,
      targetRecordId: targetRecord.id,
      kind: 'file',
      status: 'available',
      name: 'stored.bin',
      sizeBytes: DOCUMENT_QUOTA_BYTES - 10,
      contentType: 'application/octet-stream',
      createdByUserId: holder.id,
      confirmedAt: new Date(),
    })

    const readable = async (_db: unknown, _scope: unknown, ids: number[]) => new Set(ids)
    const options = { readable: { task: readable, agenda_entry: readable } }
    const target = { type: 'task' as const, id: targetRecord.id }
    // every reservation fits alone (10 bytes free), so each is accepted before any is confirmed
    const reserved = []
    for (const user of uploaders) {
      const row = await reserveFile(
        db,
        { organizationId: organization.id, userId: user.id },
        { kind: 'file', target, name: 'a.bin', sizeBytes: 10, contentType: 'application/octet-stream' },
        options,
      )
      if (typeof row === 'string') throw new Error(row)
      reserved.push({ user, row })
    }
    const storage = {
      stat: mock(async (_key: string) => ({ size: 10 })),
      deleteObject: mock(async (_key: string) => {}),
    }
    const results = await Promise.all(
      reserved.map(({ user, row }) =>
        confirmDocument(db, { organizationId: organization.id, userId: user.id }, row.id, storage, options),
      ),
    )
    const outcomes = results.map((result) => (typeof result === 'string' ? result : result.status))
    expect(outcomes.filter((outcome) => outcome === 'available')).toHaveLength(1)
    expect(outcomes.filter((outcome) => outcome === 'quota-exceeded')).toHaveLength(uploaders.length - 1)
    expect(storage.deleteObject).toHaveBeenCalledTimes(uploaders.length - 1)
  })

  // Bun SQL with prepared statements hung under concurrent transactions (a bind for another connection's statement,
  // connections left idle in transaction holding the workspace lock); `createDb` runs with `prepare: false`.
  test('40 concurrent reserves in one workspace all complete', async () => {
    const [organization] = await db.insert(organizations).values({ name: 'Conc', slug: 'conc' }).returning()
    if (!organization) throw new Error('setup')
    const people = await db
      .insert(users)
      .values([{ name: 'C0', email: 'c0@example.com' }])
      .returning()
    await db
      .insert(members)
      .values(people.map((user) => ({ organizationId: organization.id, userId: user.id, role: 'member' as const })))
    const [targetRecord] = await db
      .insert(records)
      .values({ type: 'task', organizationId: organization.id })
      .returning({ id: records.id })
    if (!targetRecord || !people[0]) throw new Error('setup')
    await db
      .insert(tasks)
      .values({ id: targetRecord.id, organizationId: organization.id, title: 'T', createdByUserId: people[0].id })

    // A `readable` that reads the table, as the tasks' adapter does: the statement runs outside the reserve's
    // transaction, on a connection of its own, while other reserves hold the workspace lock on theirs.
    const readable = async (database: Database, scope: { organizationId: number }, ids: number[]) => {
      const rows = await database
        .select({ id: tasks.id })
        .from(tasks)
        .where(and(inArray(tasks.id, ids), eq(tasks.organizationId, scope.organizationId)))
      return new Set(rows.map((row) => row.id))
    }
    const options = { readable: { task: readable, agenda_entry: readable } }
    const target = { type: 'task' as const, id: targetRecord.id }
    // 40 requests of one member at once: the same statements run on several connections at the same time, as
    // concurrent requests of the api do, and the cap answers the ones past it.
    const results = await Promise.all(
      people.flatMap((user) =>
        Array.from({ length: 40 }, () =>
          reserveFile(
            db,
            { organizationId: organization.id, userId: user.id },
            { kind: 'file', target, name: 'a.bin', sizeBytes: 1, contentType: 'application/octet-stream' },
            options,
          ),
        ),
      ),
    )
    expect(results).toHaveLength(40)
    expect(results.filter((result) => typeof result !== 'string' && result.status === 'pending')).toHaveLength(
      MAX_OPEN_UPLOADS,
    )
    expect(results.filter((result) => result === 'upload-limit')).toHaveLength(40 - MAX_OPEN_UPLOADS)
    expect(await db.$count(documents, eq(documents.organizationId, organization.id))).toBe(MAX_OPEN_UPLOADS)
  })

  test('AC-61: two concurrent removals of one document: one true, one not-found, exactly one event', async () => {
    const [organization] = await db.insert(organizations).values({ name: 'R', slug: 'r' }).returning()
    const [uploader] = await db.insert(users).values({ name: 'Up', email: 'up@example.com' }).returning()
    if (!organization || !uploader) throw new Error('setup')
    await db.insert(members).values({ organizationId: organization.id, userId: uploader.id, role: 'member' })
    const [targetRecord] = await db
      .insert(records)
      .values({ type: 'task', organizationId: organization.id })
      .returning({ id: records.id })
    if (!targetRecord) throw new Error('setup')
    await db
      .insert(tasks)
      .values({ id: targetRecord.id, organizationId: organization.id, title: 'T', createdByUserId: uploader.id })
    const [doc] = await db
      .insert(records)
      .values({ type: 'document', organizationId: organization.id })
      .returning({ id: records.id })
    if (!doc) throw new Error('setup')
    await db.insert(documents).values({
      id: doc.id,
      organizationId: organization.id,
      targetRecordId: targetRecord.id,
      kind: 'link',
      status: 'available',
      name: 'spec',
      url: 'https://example.com',
      createdByUserId: uploader.id,
      confirmedAt: new Date(),
    })

    const readable = async (_db: unknown, _scope: unknown, ids: number[]) => new Set(ids)
    const options = { readable: { task: readable, agenda_entry: readable }, storage: null }
    const scope = { organizationId: organization.id, userId: uploader.id }
    const results = await Promise.all([
      removeDocument(db, scope, doc.id, options),
      removeDocument(db, scope, doc.id, options),
    ])
    expect(results.filter((r) => r === true)).toHaveLength(1)
    expect(results.filter((r) => r === 'not-found')).toHaveLength(1)
    const trail = await listActivity(
      db,
      scope,
      { type: 'task', id: targetRecord.id },
      { readable: async (ids) => new Set(ids) },
    )
    if (typeof trail === 'string') throw new Error(trail)
    const events = trail.filter((event) => event.action === 'document_removed')
    expect(events).toHaveLength(1)
  })
})
