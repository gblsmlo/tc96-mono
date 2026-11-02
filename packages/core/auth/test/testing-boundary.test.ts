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

// A pass plant's imports must resolve, or the type check adds noise to the lint output: each one imports the testing
// entries reachable from its folder, under the extensions the ban covers.
const importAll = (list: string[]) =>
  `${list.map((specifier, index) => `import * as t${index} from '${specifier}'`).join('\n')}\nexport const x = [${list.map((_, index) => `t${index}`).join(', ')}]\n`
const entries = ['@tc96/auth/testing', '@tc96/database/testing']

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
    name: "a package's own src/testing.ts imports every testing specifier",
    file: `${plantedDir}/src/testing.ts`,
    source: importAll(entries),
    fails: false,
  },
  {
    name: 'an auth test file imports every testing specifier',
    file: `packages/core/auth/test/planted-${run}.ts`,
    source: importAll(['../src/testing', '../src/testing.js', ...entries]),
    fails: false,
  },
  {
    name: 'an api test file imports every testing specifier',
    file: `apps/api/test/planted-${run}.ts`,
    source: importAll(entries),
    fails: false,
  },
]

const cleanup = (list: Plant[] = plants) => {
  for (const { file } of list) rmSync(join(root, file), { force: true })
  rmSync(join(root, plantedDir), { force: true, recursive: true })
}

// Writes the plants, runs `step` on them and removes them in a `finally`, whatever `step` does.
const withPlants = async <T>(list: Plant[], step: () => Promise<T>) => {
  try {
    mkdirSync(join(root, plantedDir, 'src'), { recursive: true })
    for (const { file, source } of list) await Bun.write(join(root, file), source)
    return await step()
  } finally {
    cleanup(list)
  }
}

// One `vp lint` over every plant: a process per file would make this suite the slowest of the package.
const lintAll = () =>
  withPlants(plants, async () => {
    const lint = Bun.spawn([join(root, 'node_modules', '.bin', 'vp'), 'lint', ...plants.map(({ file }) => file)], {
      cwd: root,
      stdout: 'pipe',
      stderr: 'pipe',
    })
    await lint.exited
    return await new Response(lint.stdout).text()
  })

const exists = (file: string) => Bun.file(join(root, file)).exists()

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

  // `cleanup()` is not called here: the `finally` of `lintAll` has already run when `beforeAll` returns.
  test('no plant survives the run', async () => {
    for (const { file } of plants) expect(await exists(file)).toBe(false)
    expect(await exists(plantedDir)).toBe(false)
  })

  test('no plant survives a lint step that throws', async () => {
    const seen: boolean[] = []
    const failing = withPlants(plants, async () => {
      for (const { file } of plants) seen.push(await exists(file))
      throw new Error('lint step failed')
    })
    await expect(failing).rejects.toThrow('lint step failed')
    expect(seen.every(Boolean)).toBe(true)
    for (const { file } of plants) expect(await exists(file)).toBe(false)
    expect(await exists(plantedDir)).toBe(false)
  })
})

test('@tc96/auth exposes no way to pass a password hasher', async () => {
  const auth = await import('../src')
  expect(Object.keys(auth).sort()).toEqual(['CLIENT_IP_HEADER', 'MEMBERSHIP_LIMIT', 'createAuth'])
})
