import type { Database } from '../clients/postgres'
import { savedViews } from '../schemas'

/** The workspace and the member whose views are seeded. */
export type SavedViewsSeedPeople = { organizationId: number; ownerId: number }

// One saved view per collection, all by the owner. The core package tests the rows against its contract.
export async function seedSavedViews(db: Database, { organizationId, ownerId }: SavedViewsSeedPeople) {
  const base = { organizationId, ownerUserId: ownerId }
  await db.insert(savedViews).values([
    {
      ...base,
      collection: 'task',
      name: 'Pendentes urgentes',
      configuration: {
        filters: { status: 'pending', priority: 'urgent' },
        sort: { field: 'dueAt', direction: 'asc' },
        layout: 'list',
      },
    },
    {
      ...base,
      collection: 'agenda_entry',
      name: 'Esta semana',
      configuration: { filters: {}, sort: { field: 'startsAt', direction: 'asc' }, layout: 'list' },
    },
    {
      ...base,
      collection: 'note',
      name: 'Recentes',
      configuration: { filters: {}, sort: { field: 'updatedAt', direction: 'desc' }, layout: 'list' },
    },
  ])
}
