import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import type { Database } from '@tc96/database'
import { users } from '@tc96/database/schemas'
import { createPostgresTestDb } from '@tc96/database/testing'
import { eq } from 'drizzle-orm'
import { updateUser } from '../src'

// The repository on PostgreSQL through Bun SQL, the api's driver. PGlite puts SQLSTATE in `code`,
// Bun SQL in `errno`: only this file runs the branch production takes. `bun run test:pg` sets the
// URL (the Postgres of docker compose); without it, as in `bun test`, the file is skipped.

const url = process.env.TEST_POSTGRES_URL

describe.skipIf(!url)('users repository on PostgreSQL (Bun SQL)', () => {
  let db: Database
  let drop: () => Promise<void>
  beforeAll(async () => {
    ;({ db, drop } = await createPostgresTestDb(url as string))
  })
  afterAll(() => drop())

  test("updateUser returns 'email-taken' from the unique violation Bun SQL raises", async () => {
    const [, grace] = await db
      .insert(users)
      .values([
        { name: 'Ada Lovelace', email: 'ada@example.com' },
        { name: 'Grace Hopper', email: 'grace@example.com', emailVerified: true },
      ])
      .returning()
    if (!grace) throw new Error('setup: insert')
    expect(await updateUser(db, { id: grace.id, patch: { email: 'ada@example.com' } })).toBe('email-taken')
  })

  test('updateUser unverifies a new email in the same statement', async () => {
    const [grace] = await db.select().from(users).where(eq(users.email, 'grace@example.com'))
    if (!grace) throw new Error('setup: select')
    expect(await updateUser(db, { id: grace.id, patch: { email: 'grace@example.com' } })).toMatchObject({
      emailVerified: true,
    })
    expect(await updateUser(db, { id: grace.id, patch: { email: 'grace.h@example.com' } })).toMatchObject({
      emailVerified: false,
    })
  })
})
