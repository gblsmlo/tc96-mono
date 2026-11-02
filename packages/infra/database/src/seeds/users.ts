import { hashPassword } from 'better-auth/crypto'
import { sql } from 'drizzle-orm'
import { seed } from 'drizzle-seed'
import type { Database } from '../clients/postgres'
import { accounts, users } from '../schemas'

/** Every seeded user signs in with its email and this password. Development data only. */
export const SEED_PASSWORD = 'tc96-dev-password'

// drizzle-seed knows only the SQL types, so name and email are refined. The core package tests the
// rows against its contract. The timestamps share one instant: random ones put updatedAt before
// createdAt. emailVerified and image start as Better Auth starts a sign-up.
//
// Each user gets the `credential` account Better Auth's sign-up writes (`accountId` is the user id,
// the password hashed with Better Auth's own `hashPassword`), so a seeded user can sign in. One
// hash serves every account: scrypt is slow on purpose.
//
// `hashPassword` defaults to Better Auth's; a test passes a fast one, since this package imports no core package.
export const seedUsers = async (
  db: Database,
  count = 20,
  { hashPassword: hash = hashPassword }: { hashPassword?: (password: string) => Promise<string> } = {},
) => {
  const seededAt = new Date()
  await seed(db, { users }, { seed: 1 }).refine((f) => ({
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
  // drizzle-seed writes explicit ids (1..count) and leaves the identity sequence at its start, so the next
  // insert that takes the default id (the workspace owner) would collide: move the sequence past the last id.
  await db.execute(sql`select setval(pg_get_serial_sequence('users', 'id'), (select max(id) from users))`)
  const password = await hash(SEED_PASSWORD)
  const ids = await db.select({ id: users.id }).from(users)
  await db
    .insert(accounts)
    .values(ids.map(({ id }) => ({ userId: id, accountId: String(id), providerId: 'credential', password })))
}
