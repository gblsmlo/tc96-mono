import { describe, expect, test } from 'bun:test'
import { generateDrizzleJson, generateMigration } from 'drizzle-kit/api'
import { fixtureMigrationsFolder } from '../src/migrations'
import * as schema from '../src/schema'

type Journal = { entries: { idx: number; tag: string }[] }

// `@tc96/auth-schemas` generates the fixture migrations from its own hand-written `users`; this kit's
// `./schema` builds the same table with `userColumns`. config and api migrate the SQL and query through this
// schema, so the two must agree: this diffs `./schema` against the last snapshot, as `drizzle-kit generate` would.
describe('the fixture schema of @tc96/auth-testing', () => {
  test('matches the fixture migrations: generate would write nothing', async () => {
    const journal: Journal = await Bun.file(`${fixtureMigrationsFolder}/meta/_journal.json`).json()
    const last = journal.entries.at(-1)
    if (!last) throw new Error('setup: no migration in the journal')
    const snapshot = await Bun.file(
      `${fixtureMigrationsFolder}/meta/${String(last.idx).padStart(4, '0')}_snapshot.json`,
    ).json()

    const current = generateDrizzleJson(schema, snapshot.id, undefined, 'snake_case')
    expect(await generateMigration(snapshot, current), 'the kit schema drifted from the fixture SQL').toEqual([])
  })
})
