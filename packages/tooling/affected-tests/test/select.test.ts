import { describe, expect, test } from 'bun:test'
import { dirname, join, resolve } from 'node:path'
import {
  ownerOf,
  REPOSITORY_WIDE,
  ROOT_READERS,
  readWorkspaces,
  selectWorkspaces,
  testCommand,
  type Workspace,
} from '../src'

const ROOT = resolve(import.meta.dir, '../../../..')

const WORKSPACES: Workspace[] = [
  { dir: 'packages/core/tasks', name: '@tc96/tasks' },
  { dir: 'packages/infra/database', name: '@tc96/database' },
  { dir: 'packages/infra/vocabulary', name: '@tc96/vocabulary' },
  { dir: 'apps/api', name: '@tc96/api' },
]

describe('ownerOf', () => {
  test('a file belongs to the workspace whose folder contains it', () => {
    expect(ownerOf('packages/core/tasks/src/use-cases.ts', WORKSPACES)?.name).toBe('@tc96/tasks')
  })

  test('the deepest folder wins when two workspaces nest', () => {
    const nested = [...WORKSPACES, { dir: 'packages/core/tasks/fixtures', name: '@tc96/tasks-fixtures' }]
    expect(ownerOf('packages/core/tasks/fixtures/a.ts', nested)?.name).toBe('@tc96/tasks-fixtures')
  })

  test('a folder that only shares a prefix is not the owner', () => {
    expect(ownerOf('packages/core/tasks-extra/src/a.ts', WORKSPACES)).toBeUndefined()
  })

  test('a root file belongs to no workspace', () => {
    expect(ownerOf('bunfig.toml', WORKSPACES)).toBeUndefined()
  })
})

describe('selectWorkspaces', () => {
  test('each changed workspace runs once with its dependents, and the repository-wide workspaces run alone', () => {
    expect(
      selectWorkspaces(
        [
          'packages/infra/vocabulary/src/months.ts',
          'packages/core/tasks/src/rules.ts',
          'packages/core/tasks/test/rules.test.ts',
        ],
        WORKSPACES,
      ),
    ).toEqual({
      all: false,
      withDependents: ['@tc96/tasks', '@tc96/vocabulary'],
      alone: [...REPOSITORY_WIDE].sort(),
    })
  })

  test('a root config or the lockfile selects every workspace', () => {
    expect(selectWorkspaces(['packages/core/tasks/src/rules.ts', 'bun.lock'], WORKSPACES)).toEqual({ all: true })
    expect(selectWorkspaces(['bunfig.toml'], WORKSPACES)).toEqual({ all: true })
    expect(selectWorkspaces(['package.json'], WORKSPACES)).toEqual({ all: true })
  })

  test('a root document alone selects nothing', () => {
    expect(selectWorkspaces(['README.md', 'AGENTS.md', '.specs/adr/0001-x.md', 'docs/TESTING.md'], WORKSPACES)).toEqual(
      { all: false, withDependents: [], alone: [] },
    )
  })

  test('a file only some tests read from the root selects only them', () => {
    expect(selectWorkspaces(['CHANGELOG.md', '.tc96-template.json'], WORKSPACES)).toEqual({
      all: false,
      withDependents: [],
      alone: ['@tc96/template'],
    })
  })

  test('a document name inside a workspace still marks that workspace', () => {
    expect(selectWorkspaces(['packages/core/tasks/README.md'], WORKSPACES)).toEqual({
      all: false,
      withDependents: ['@tc96/tasks'],
      alone: [...REPOSITORY_WIDE].sort(),
    })
  })

  test('no changed file selects nothing', () => {
    expect(selectWorkspaces([], WORKSPACES)).toEqual({ all: false, withDependents: [], alone: [] })
  })

  test('a repository-wide workspace the change touches runs once, with its dependents', () => {
    const selection = selectWorkspaces(['apps/api/src/app.ts'], WORKSPACES)
    expect(selection).toMatchObject({ withDependents: ['@tc96/api'] })
    expect(selection.all === false && selection.alone).not.toContain('@tc96/api')
  })
})

describe('the repository-wide lists hold for this repository', () => {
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

  test('every workspace whose tests read the root is repository-wide or a root reader', async () => {
    const allowed = new Set([...REPOSITORY_WIDE, ...Object.values(ROOT_READERS).flat()])
    const reaching = await workspacesReachingRoot()
    expect(reaching.length).toBeGreaterThan(0)
    expect(reaching.filter((name) => !allowed.has(name))).toEqual([])
  })

  test('every name in the lists is a workspace of this repository', async () => {
    const names = new Set((await readWorkspaces(ROOT)).map(({ name }) => name))
    const listed = [...REPOSITORY_WIDE, ...Object.values(ROOT_READERS).flat()]
    expect(listed.filter((name) => !names.has(name))).toEqual([])
  })
})

describe('testCommand', () => {
  test('runs the touched workspaces with their dependents and the readers alone, in parallel, past a failure', () => {
    expect(
      testCommand({ all: false, withDependents: ['@tc96/tasks', '@tc96/vocabulary'], alone: ['@tc96/boundaries'] }),
    ).toEqual([
      'bun',
      'run',
      '--parallel',
      '--no-exit-on-error',
      '--filter',
      '...@tc96/tasks',
      '--filter',
      '...@tc96/vocabulary',
      '--filter',
      '@tc96/boundaries',
      'test',
    ])
  })

  test('runs every workspace when the selection is all', () => {
    expect(testCommand({ all: true })).toEqual([
      'bun',
      'run',
      '--parallel',
      '--no-exit-on-error',
      '--filter',
      '*',
      'test',
    ])
  })

  test('never narrows a workspace with --changed', () => {
    const command = testCommand({ all: false, withDependents: ['@tc96/tasks'], alone: [] })
    expect(command?.some((arg) => arg.startsWith('--changed'))).toBe(false)
  })

  test('has no command when nothing changed', () => {
    expect(testCommand({ all: false, withDependents: [], alone: [] })).toBeNull()
  })
})

describe('readWorkspaces on this repository', () => {
  test('finds every workspace the root lists, this runner included, by folder and name', async () => {
    const workspaces = await readWorkspaces(ROOT)
    expect(workspaces).toContainEqual({ dir: 'packages/core/tasks', name: '@tc96/tasks' })
    expect(workspaces).toContainEqual({ dir: 'packages/tooling/affected-tests', name: '@tc96/affected-tests' })
    expect(workspaces).toContainEqual({ dir: 'apps/api', name: '@tc96/api' })
    expect(new Set(workspaces.map(({ dir }) => dir)).size).toBe(workspaces.length)
  })
})
