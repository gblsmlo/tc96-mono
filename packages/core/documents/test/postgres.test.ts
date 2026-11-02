import { afterAll, beforeAll, describe, expect, mock, test } from 'bun:test'
import { listActivity } from '@tc96/activity'
import type { Database } from '@tc96/database'
import { documents, members, organizations, records, tasks, users } from '@tc96/database/schemas'
import { createPostgresTestDb } from '@tc96/database/testing'
import { confirmDocument, DOCUMENT_QUOTA_BYTES, removeDocument, reserveFile } from '../src'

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
