import { describe, expect, test } from 'bun:test'
import { savedViews } from '@tc96/database/schemas'
import { seedSavedViews } from '@tc96/database/seeds'
import { createTestDb, seedWorkspaces } from '@tc96/database/testing'
import { createSavedViewBody, savedViewResponse } from '../src'

describe('the saved views seed', () => {
  test('C74: writes one view per collection that passes the contract', async () => {
    const db = await createTestDb()
    const { a } = await seedWorkspaces(db)
    await seedSavedViews(db, a)
    const rows = await db.select().from(savedViews)
    expect(new Set(rows.map((row) => row.collection))).toEqual(new Set(['task', 'agenda_entry', 'note']))
    expect(rows).toHaveLength(3)
    for (const row of rows) {
      const { name, collection, configuration } = row
      expect(row.organizationId).toBe(a.organizationId)
      expect(createSavedViewBody.safeParse({ name, collection, configuration }).success, name).toBe(true)
      expect(savedViewResponse.safeParse(row).success, name).toBe(true)
    }
  })
})
