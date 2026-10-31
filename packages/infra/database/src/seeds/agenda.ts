import type { Database } from '../clients/postgres'
import { agendaEntries, records } from '../schemas'

const DAY = 24 * 60 * 60 * 1000
const HOUR = 60 * 60 * 1000

/** The members that organize the seeded entries: two different ones, so the organizer rule shows on both. */
export type AgendaSeedPeople = { organizationId: number; ownerId: number; adminId: number }

// Development agenda around today: one entry by the owner, one by the admin, and a cancelled one by the owner.
// Each row is a `records` row and its entry, written the way the repository writes them. The core package tests the
// rows against its contract.
export async function seedAgenda(db: Database, { organizationId, ownerId, adminId }: AgendaSeedPeople) {
  const now = Date.now()
  const entries = [
    { organizerUserId: ownerId, title: 'Reunião de alinhamento', startsAt: now + DAY, endsAt: now + DAY + HOUR },
    {
      organizerUserId: adminId,
      title: 'Almoço com o cliente',
      startsAt: now + 2 * DAY,
      endsAt: now + 2 * DAY + 2 * HOUR,
      location: 'Restaurante Central',
    },
    {
      organizerUserId: ownerId,
      title: 'Visita ao escritório novo',
      startsAt: now + 3 * DAY,
      endsAt: now + 3 * DAY + HOUR,
      description: 'Adiada para o mês seguinte.',
      cancelledAt: new Date(now),
    },
  ]
  for (const { startsAt, endsAt, ...entry } of entries) {
    const [record] = await db
      .insert(records)
      .values({ type: 'agenda_entry', organizationId })
      .returning({ id: records.id })
    if (!record) throw new Error('seed: agenda record not created')
    await db
      .insert(agendaEntries)
      .values({ ...entry, id: record.id, organizationId, startsAt: new Date(startsAt), endsAt: new Date(endsAt) })
  }
}
