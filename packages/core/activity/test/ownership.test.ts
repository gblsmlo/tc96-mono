import { describe, expect, test } from 'bun:test'
import { Glob } from 'bun'
import { rmSync } from 'node:fs'
import { join } from 'node:path'

// I58: the activity table has one importer, @tc96/activity (ADR-0002 invariants). Two proofs: a scan of every source
// file for the table's names, and the linter failing on a planted import.

const root = join(import.meta.dir, '..', '..', '..', '..')
const tableNames = ['activityEvents', 'activityActorType', 'activityEventSelectSchema', 'activityEventInsertSchema']

describe('the activity table has one importer (I58)', () => {
  test('no file outside @tc96/activity, and outside the database package that declares it, names the table', async () => {
    const hits: string[] = []
    const glob = new Glob('{apps,packages}/**/*.{ts,tsx}')
    for await (const path of glob.scan({ cwd: root })) {
      if (/node_modules|\/dist\/|\.output|\.astro/.test(path)) continue
      if (path.startsWith('packages/core/activity/') || path.startsWith('packages/infra/database/')) continue
      const text = await Bun.file(join(root, path)).text()
      if (tableNames.some((name) => new RegExp(`\\b${name}\\b`).test(text))) hits.push(path)
    }
    expect(hits).toEqual([])
  })

  const lint = async (file: string, source: string) => {
    const path = join(root, file)
    await Bun.write(path, source)
    try {
      const run = Bun.spawn([join(root, 'node_modules', '.bin', 'vp'), 'lint', file], {
        cwd: root,
        stdout: 'pipe',
        stderr: 'pipe',
      })
      await run.exited
      return run.exitCode
    } finally {
      rmSync(path, { force: true })
    }
  }

  const planted = [
    ['a domain package', 'packages/core/records/src/planted.ts', 0],
    ['an app', 'apps/api/src/planted.ts', 0],
  ] as const
  const source = "import { activityEvents } from '@tc96/database/schemas'\nexport const x = activityEvents\n"

  for (const [name, file] of planted) {
    test(`a planted import in ${name} fails lint`, async () => {
      expect(await lint(file, source)).not.toBe(0)
    }, 60_000)
  }

  test('the same import inside @tc96/activity passes lint', async () => {
    expect(await lint('packages/core/activity/src/planted.ts', source)).toBe(0)
  }, 60_000)
})
