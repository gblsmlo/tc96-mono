import { describe, expect, test } from 'bun:test'
import { recordLinks, records } from '@tc96/database/schemas'
import { seedAgenda, seedLinks } from '@tc96/database/seeds'
import { createTestDb, seedWorkspaces } from '@tc96/database/testing'
import { eq } from 'drizzle-orm'
import { createRecordLinkBody } from '../src'

describe('the links seed', () => {
  test('C74: writes one link between a task and an agenda entry that passes the contract', async () => {
    const db = await createTestDb()
    const { a } = await seedWorkspaces(db)
    await seedAgenda(db, a)
    await seedLinks(db, a)
    const rows = await db.select().from(recordLinks)
    expect(rows).toHaveLength(1)
    const [row] = rows
    if (!row) throw new Error('no link')
    expect(row.organizationId).toBe(a.organizationId)
    const typeOf = async (id: number) => (await db.select().from(records).where(eq(records.id, id)))[0]?.type
    const from = { type: await typeOf(row.fromRecordId), id: row.fromRecordId }
    const to = { type: await typeOf(row.toRecordId), id: row.toRecordId }
    expect(new Set([from.type, to.type])).toEqual(new Set(['task', 'agenda_entry']))
    expect(createRecordLinkBody.safeParse({ from, to }).success).toBe(true)
  })
})
