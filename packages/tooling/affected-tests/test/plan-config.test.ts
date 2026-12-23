import { describe, expect, test } from 'bun:test'
import { dirname, join, resolve } from 'node:path'
import { ownerOf, parseConfig, readWorkspaces, selectionRules } from '@tc96/ci-kit'

const ROOT = resolve(import.meta.dir, '../../../..')

const readConfig = async () => {
  const config = parseConfig(await Bun.file(join(ROOT, '.github/ci/plan.json')).json())
  if (typeof config === 'string') throw new Error(config)
  return config
}

describe('the plan config of this repository', () => {
  test('is valid, and a pull request without the ci label still runs every repository job its files match', async () => {
    const config = await readConfig()
    expect([...(config.unlabeled ?? [])].sort()).toEqual(Object.keys(config.jobs).sort())
  })
})

describe('the reader lists hold for this repository', () => {
  const TEST_FILES = new Bun.Glob('{apps,packages}/**/test/**/*.{ts,tsx}')
  const ROOT_CALL = /(?:resolve|join)\(\s*import\.meta\.dir\s*,([^)]*)\)/g

  /** The workspaces whose tests build a path to the repository root itself, from `import.meta.dir`. */
  const workspacesReachingRoot = async () => {
    const workspaces = await readWorkspaces(ROOT)
    const reaching = new Set<string>()
    for (const path of TEST_FILES.scanSync({ cwd: ROOT })) {
      if (path.includes('node_modules/')) continue
      const text = await Bun.file(join(ROOT, path)).text()
      for (const [, args = ''] of text.matchAll(ROOT_CALL)) {
        const segments = [...args.matchAll(/'([^']*)'/g)].map(([, segment]) => segment ?? '')
        if (resolve(ROOT, dirname(path), ...segments) === ROOT) {
          const owner = ownerOf(path, workspaces)
          if (owner) reaching.add(owner.name)
        }
      }
    }
    return [...reaching].sort()
  }

  test('every workspace whose tests read the root is repository-wide or a reader', async () => {
    const { readers, repositoryWide } = selectionRules(await readConfig())
    const allowed = new Set([...repositoryWide, ...Object.values(readers).flat()])
    const reaching = await workspacesReachingRoot()
    expect(reaching.length).toBeGreaterThan(0)
    expect(reaching.filter((name) => !allowed.has(name))).toEqual([])
  })

  test('every name in the lists is a workspace of this repository', async () => {
    const { readers, repositoryWide } = selectionRules(await readConfig())
    const names = new Set((await readWorkspaces(ROOT)).map(({ name }) => name))
    const listed = [...repositoryWide, ...Object.values(readers).flat()]
    expect(listed.filter((name) => !names.has(name))).toEqual([])
  })
})
