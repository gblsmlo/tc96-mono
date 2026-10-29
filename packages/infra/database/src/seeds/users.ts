import { seed } from 'drizzle-seed'
import type { Database } from '../clients/postgres'
import { users } from '../schemas'

// drizzle-seed knows only the SQL types, so name and email are refined. The core package tests the
// rows against its contract.
export const seedUsers = (db: Database, count = 20) =>
  seed(db, { users }, { seed: 1 }).refine((f) => ({
    users: { count, columns: { name: f.fullName(), email: f.email() } },
  }))
