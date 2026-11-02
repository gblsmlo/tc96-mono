import { beforeAll, describe, expect, test } from 'bun:test'
import { rmSync } from 'node:fs'
import { join } from 'node:path'

// A package's `testing` entry holds test doubles (here a fast password hasher in place of scrypt). The lint block in
// vite.config.ts keeps it out of production code: a planted import must fail `vp lint` with that rule, and tests stay
// free to use it. Each plant resolves and type-checks, so the only thing that can fail it is the rule.

const root = join(import.meta.dir, '..', '..', '..', '..')

// One `vp lint` over every plant: a process per file would make this suite the slowest of the package.
const lintAll = async (plants: [file: string, source: string][]) => {
  const files = plants.map(([file]) => file)
  for (const [file, source] of plants) await Bun.write(join(root, file), source)
  try {
    const run = Bun.spawn([join(root, 'node_modules', '.bin', 'vp'), 'lint', ...files], {
      cwd: root,
      stdout: 'pipe',
      stderr: 'pipe',
    })
    await run.exited
    return await new Response(run.stdout).text()
  } finally {
    for (const file of files) rmSync(join(root, file), { force: true })
  }
}

const planted: [string, string, string, number][] = [
  [
    'an app src file imports @tc96/auth/testing',
    'apps/api/src/planted.ts',
    "import { testPasswordHasher } from '@tc96/auth/testing'\nexport const x = testPasswordHasher\n",
    1,
  ],
  [
    'a core src file imports @tc96/database/testing',
    'packages/core/workspaces/src/planted.ts',
    "import { createTestDb } from '@tc96/database/testing'\nexport const x = createTestDb\n",
    1,
  ],
  [
    'an auth src file imports its own testing module by path',
    'packages/core/auth/src/planted.ts',
    "import { testPasswordHasher } from './testing'\nexport const x = testPasswordHasher\n",
    1,
  ],
  [
    'an infra src file imports @tc96/database/testing',
    'packages/infra/storage/src/planted.ts',
    "import { createTestDb } from '@tc96/database/testing'\nexport const x = createTestDb\n",
    1,
  ],
  [
    'an auth test file imports its testing module (allowed)',
    'packages/core/auth/test/planted.ts',
    "import { testPasswordHasher } from '../src/testing'\nexport const x = testPasswordHasher\n",
    0,
  ],
  [
    'an api test file imports @tc96/auth/testing (allowed)',
    'apps/api/test/planted.ts',
    "import { createTestAuth } from '@tc96/auth/testing'\nexport const x = createTestAuth\n",
    0,
  ],
]

describe('the testing entry stays out of production code', () => {
  let out = ''
  beforeAll(async () => {
    out = await lintAll(planted.map(([, file, source]) => [file, source]))
  }, 60_000)

  for (const [name, file, , exit] of planted) {
    test(`${name} ${exit === 0 ? 'passes' : 'fails'} lint`, () => {
      const reported = out.split('\n').filter((line) => line.startsWith(`${file}:`))
      if (exit === 0) expect(reported).toEqual([])
      else expect(reported.some((line) => line.includes('no-restricted-imports'))).toBe(true)
    })
  }
})

test('@tc96/auth exposes no way to pass a password hasher', async () => {
  const auth = await import('../src')
  expect(Object.keys(auth).sort()).toEqual(['CLIENT_IP_HEADER', 'MEMBERSHIP_LIMIT', 'createAuth'])
})
