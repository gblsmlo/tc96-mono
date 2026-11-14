import { describe, expect, test } from 'bun:test'
import { generateDrizzleJson, generateMigration } from 'drizzle-kit/api'
import { fixtureMigrationsFolder as drizzleDir } from './fixture-db'
import * as schema from './schema'

type Journal = { entries: { idx: number; tag: string }[] }

// A change to the factory without `bun run db:generate` leaves the fixture migrations behind the schema every other
// database test builds on. This one diffs test/schema.ts against the last snapshot, as `generate` would.

describe('fixture migrations', () => {
  test('match test/schema.ts: db:generate has nothing left to write', async () => {
    const journal: Journal = await Bun.file(`${drizzleDir}/meta/_journal.json`).json()
    const last = journal.entries.at(-1)
    if (!last) throw new Error('setup: no migration in the journal')
    const snapshot = await Bun.file(`${drizzleDir}/meta/${String(last.idx).padStart(4, '0')}_snapshot.json`).json()

    const current = generateDrizzleJson(schema, snapshot.id, undefined, 'snake_case')
    expect(await generateMigration(snapshot, current), 'run `bun run db:generate`').toEqual([])
  })
})
