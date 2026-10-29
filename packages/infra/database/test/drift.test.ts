import { describe, expect, test } from 'bun:test'
import { generateDrizzleJson, generateMigration } from 'drizzle-kit/api'
import * as schema from '../src/schemas'

const drizzleDir = `${import.meta.dir}/../drizzle`

type Journal = { entries: { idx: number; tag: string }[] }

// A table changed in src/schemas without `bun run db:generate` passes every other test that builds
// on the schema. This one diffs the schema against the last snapshot, as `generate` would.

describe('migrations', () => {
  test('match src/schemas: db:generate has nothing left to write', async () => {
    const journal: Journal = await Bun.file(`${drizzleDir}/meta/_journal.json`).json()
    const last = journal.entries.at(-1)
    if (!last) throw new Error('setup: no migration in the journal')
    const snapshot = await Bun.file(`${drizzleDir}/meta/${String(last.idx).padStart(4, '0')}_snapshot.json`).json()

    const current = generateDrizzleJson(schema, snapshot.id, undefined, 'snake_case')
    expect(await generateMigration(snapshot, current), 'run `bun run db:generate`').toEqual([])
  })
})
