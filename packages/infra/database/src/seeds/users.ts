import { seed } from 'drizzle-seed'
import type { Database } from '../clients/postgres'
import { users } from '../schemas'

// drizzle-seed knows only the SQL types, so name and email are refined. test/seed.test.ts holds the
// rows to the contract of @tc96/users. The timestamps share one instant: random ones put updatedAt before
// createdAt. emailVerified and image start as Better Auth starts a sign-up. No user gets an account:
// sign up through /api/auth to log in.
export const seedUsers = (db: Database, count = 20) => {
  const seededAt = new Date()
  return seed(db, { users }, { seed: 1 }).refine((f) => ({
    users: {
      count,
      columns: {
        name: f.fullName(),
        email: f.email(),
        emailVerified: f.default({ defaultValue: false }),
        image: f.default({ defaultValue: null }),
        createdAt: f.default({ defaultValue: seededAt }),
        updatedAt: f.default({ defaultValue: seededAt }),
      },
    },
  }))
}
