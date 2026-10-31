import { describe, expect, test } from 'bun:test'
import { agendaEntries } from '@tc96/database/schemas'
import { seedAgenda } from '@tc96/database/seeds'
import { createTestDb, seedWorkspaces } from '@tc96/database/testing'
import { agendaResponse, createAgendaBody } from '../src'

describe('the agenda seed', () => {
  test('C56: writes entries by two different members that pass the contract', async () => {
    const db = await createTestDb()
    const { a } = await seedWorkspaces(db)
    await seedAgenda(db, a)
    const rows = await db.select().from(agendaEntries)
    expect(rows.length).toBeGreaterThan(1)
    expect(new Set(rows.map((row) => row.organizerUserId)).size).toBeGreaterThan(1)
    for (const { organizationId, ...row } of rows) {
      const { title, startsAt, endsAt, isAllDay, description, location } = row
      const input = {
        title,
        startsAt,
        endsAt,
        isAllDay,
        description: description ?? undefined,
        location: location ?? undefined,
      }
      expect(createAgendaBody.safeParse(input).success, title).toBe(true)
      expect(agendaResponse.safeParse(row).success, title).toBe(true)
      expect(organizationId).toBe(a.organizationId)
    }
  })
})
