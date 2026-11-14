import { describe, expect, test } from 'bun:test'
import { generateDrizzleJson, generateMigration } from 'drizzle-kit/api'
import { integer, pgTable } from 'drizzle-orm/pg-core'
import { authSchema, timestamps, userColumns } from '../../src/tables'

const snapshotFile = `${import.meta.dir}/../fixtures/tc96-mono-0003_snapshot.json`

// test/schema.ts writes `users` by hand; this builds it from the public builders instead, so `userColumns`
// (names, types, not-null, defaults, the email unique) is checked against the consumer's snapshot too.
describe('userColumns', () => {
  test('with an identity id and timestamps, reproduces the users table of tc96-mono', async () => {
    const users = pgTable('users', {
      id: integer().primaryKey().generatedAlwaysAsIdentity(),
      ...userColumns,
      ...timestamps,
    })
    const snapshot = await Bun.file(snapshotFile).json()

    const current = generateDrizzleJson({ users, ...authSchema({ users }) }, snapshot.id, undefined, 'snake_case')
    expect(await generateMigration(snapshot, current)).toEqual([])
  })
})
