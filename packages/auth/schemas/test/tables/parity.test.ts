import { describe, expect, test } from 'bun:test'
import { generateDrizzleJson, generateMigration } from 'drizzle-kit/api'
import * as schema from '../schema'

// test/fixtures/tc96-mono-0003_snapshot.json is a verbatim copy of tc96-mono's
// packages/infra/database/drizzle/meta/0003_snapshot.json: the users table and the six hand-written auth tables
// the factory replaces. An empty diff is what lets the consumer adopt `authSchema({ users })` without a migration
// (ADR-0002, AC-2). Refresh the copy only when the consumer's auth tables change on purpose.
const snapshotFile = `${import.meta.dir}/../fixtures/tc96-mono-0003_snapshot.json`

describe('authSchema({ users }) against the tc96-mono snapshot', () => {
  test('reproduces the DDL of the consumer: no migration to write', async () => {
    const snapshot = await Bun.file(snapshotFile).json()

    const current = generateDrizzleJson(schema, snapshot.id, undefined, 'snake_case')
    expect(await generateMigration(snapshot, current)).toEqual([])
  })
})
