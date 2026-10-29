import { seed } from 'drizzle-seed'
import type { Database } from '../clients/postgres'
import { users } from '../schemas'

// drizzle-seed knows only the SQL types, so name and email are refined. The core package tests the
// rows against its contract. The timestamps share one instant: random ones put updatedAt before
// createdAt.
export const seedUsers = (db: Database, count = 20) => {
  const seededAt = new Date()
  return seed(db, { users }, { seed: 1 }).refine((f) => ({
    users: {
      count,
      columns: {
        name: f.fullName(),
        email: f.email(),
        createdAt: f.default({ defaultValue: seededAt }),
        updatedAt: f.default({ defaultValue: seededAt }),
      },
    },
  }))
}
