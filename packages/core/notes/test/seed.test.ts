import { describe, expect, test } from 'bun:test'
import { notes } from '@tc96/database/schemas'
import { seedNotes } from '@tc96/database/seeds'
import { createTestDb, seedWorkspaces } from '@tc96/database/testing'
import { createNoteBody, noteResponse } from '../src'

describe('the notes seed', () => {
  test('C56: writes notes by two different members that pass the contract', async () => {
    const db = await createTestDb()
    const { a } = await seedWorkspaces(db)
    await seedNotes(db, a)
    const rows = await db.select().from(notes)
    expect(rows.length).toBeGreaterThan(1)
    expect(new Set(rows.map((row) => row.ownerUserId)).size).toBeGreaterThan(1)
    for (const { organizationId, ...row } of rows) {
      expect(organizationId).toBe(a.organizationId)
      expect(createNoteBody.safeParse({ title: row.title, body: row.body }).success, row.title).toBe(true)
      expect(noteResponse.safeParse(row).success, row.title).toBe(true)
    }
  })
})
