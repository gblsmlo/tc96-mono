import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { mkdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'

// A package's `testing` entry holds test doubles (here a fast password hasher in place of scrypt). The lint block in
// vite.config.ts keeps it out of production code: a planted import must fail `vp lint` with that rule, under any
// extension, and tests stay free to use it (I82). A plant is a file written for this run only: its name carries a
// per-run id, and the one that must sit at `src/testing.ts` lives in a package folder of its own, so no plant ever
// takes the name of a real file. `finally` and `afterAll` remove every one, even when the lint run or an assertion fails.

const root = join(import.meta.dir, '..', '..', '..', '..')
const run = crypto.randomUUID().slice(0, 8)
const plantedDir = `packages/core/planted-${run}`

type Plant = { name: string; file: string; source: string; fails: boolean }

const specifiers = ['./testing.js', '../testing.mjs', '@tc96/auth/testing.ts', '@tc96/database/testing']
const productionFolders = ['apps/api/src', 'packages/core/workspaces/src', 'packages/infra/storage/src']

const plants: Plant[] = [
  ...productionFolders.flatMap((folder) =>
    specifiers.map((specifier, index) => ({
      name: `${folder} imports '${specifier}'`,
      file: `${folder}/planted-${run}-${index}.ts`,
      source: `import * as testing from '${specifier}'\nexport const x = testing\n`,
      fails: true,
    })),
  ),
  {
    name: "a package's own src/testing.ts imports another testing entry",
    file: `${plantedDir}/src/testing.ts`,
    source: "import { testPasswordHasher } from '@tc96/auth/testing'\nexport const x = testPasswordHasher\n",
    fails: false,
  },
  {
    name: 'an auth test file imports its testing module',
    file: `packages/core/auth/test/planted-${run}.ts`,
    source: "import { testPasswordHasher } from '../src/testing'\nexport const x = testPasswordHasher\n",
    fails: false,
  },
  {
    name: 'an api test file imports @tc96/auth/testing',
    file: `apps/api/test/planted-${run}.ts`,
    source: "import { createTestAuth } from '@tc96/auth/testing'\nexport const x = createTestAuth\n",
    fails: false,
  },
]

const cleanup = () => {
  for (const { file } of plants) rmSync(join(root, file), { force: true })
  rmSync(join(root, plantedDir), { force: true, recursive: true })
}

// One `vp lint` over every plant: a process per file would make this suite the slowest of the package.
const lintAll = async () => {
  try {
    mkdirSync(join(root, plantedDir, 'src'), { recursive: true })
    for (const { file, source } of plants) await Bun.write(join(root, file), source)
    const run = Bun.spawn([join(root, 'node_modules', '.bin', 'vp'), 'lint', ...plants.map(({ file }) => file)], {
      cwd: root,
      stdout: 'pipe',
      stderr: 'pipe',
    })
    await run.exited
    return await new Response(run.stdout).text()
  } finally {
    cleanup()
  }
}

describe('the testing entry stays out of production code', () => {
  let out = ''
  beforeAll(async () => {
    out = await lintAll()
  }, 60_000)
  afterAll(cleanup)

  for (const { name, file, fails } of plants) {
    test(`${name} ${fails ? 'fails' : 'passes'} lint`, () => {
      const reported = out.split('\n').filter((line) => line.startsWith(`${file}:`))
      if (fails) expect(reported.some((line) => line.includes('no-restricted-imports'))).toBe(true)
      else expect(reported).toEqual([])
    })
  }

  test('no plant survives the run', async () => {
    cleanup()
    for (const { file } of plants) expect(await Bun.file(join(root, file)).exists()).toBe(false)
  })
})

test('@tc96/auth exposes no way to pass a password hasher', async () => {
  const auth = await import('../src')
  expect(Object.keys(auth).sort()).toEqual(['MEMBERSHIP_LIMIT', 'createAuth'])
})
