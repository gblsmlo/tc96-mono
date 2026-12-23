import { describe, expect, test } from 'bun:test'
import { existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { readWorkspaces } from '../src'

const ROOT = resolve(import.meta.dir, '../../../..')
const TEST_FILES = new Bun.Glob('{apps,packages}/**/test/**/*.{ts,tsx}')
const ROOT_CALL = /(?:resolve|join)\(\s*import\.meta\.dir\s*,([^)]*)\)/g

/** The workspaces whose tests build a path to the repository root itself, from `import.meta.dir`. */
const workspacesReachingRoot = async (dirs: string[]) => {
  const reaching = new Set<string>()
  for (const path of TEST_FILES.scanSync({ cwd: ROOT })) {
    if (path.includes('node_modules/')) continue
    const text = await Bun.file(join(ROOT, path)).text()
    for (const [, args = ''] of text.matchAll(ROOT_CALL)) {
      const segments = [...args.matchAll(/'([^']*)'/g)].map(([, segment]) => segment ?? '')
      if (resolve(ROOT, dirname(path), ...segments) !== ROOT) continue
      const owner = dirs.filter((dir) => path.startsWith(`${dir}/`)).sort((a, b) => b.length - a.length)[0]
      if (owner) reaching.add(owner)
    }
  }
  return [...reaching].sort()
}

/** The inputs a workspace's `moon.yml` declares for its `test` task, or none without the file. */
const testInputs = async (dir: string): Promise<string[]> => {
  const path = join(ROOT, dir, 'moon.yml')
  if (!existsSync(path)) return []
  const config = Bun.YAML.parse(await Bun.file(path).text()) as { tasks?: { test?: { inputs?: unknown[] } } }
  return (config.tasks?.test?.inputs ?? []).filter((input): input is string => typeof input === 'string')
}

describe('the moon inputs of this repository', () => {
  test('every workspace whose tests read the root declares a path outside its folder as a test input', async () => {
    const reaching = await workspacesReachingRoot(readWorkspaces(ROOT).map(({ dir }) => dir))
    expect(reaching.length).toBeGreaterThan(0)
    const undeclared = []
    for (const dir of reaching)
      if (!(await testInputs(dir)).some((input) => input.startsWith('/'))) undeclared.push(dir)
    expect(undeclared).toEqual([])
  })
})
