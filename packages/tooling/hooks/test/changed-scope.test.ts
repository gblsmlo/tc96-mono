import { describe, expect, test } from 'bun:test'
import { leftToCiLine, moonInput, pathsOf, splitChangedFiles } from '../src/changed-scope'

const WORKSPACES = ['apps/*', 'packages/config', 'packages/core/*']

describe('splitChangedFiles', () => {
  test('a file inside a workspace is checked here, at any depth and with a leading dot', () => {
    const files = [
      'apps/api/.env.example',
      'apps/api/package.json',
      'packages/config/tsconfig.base.json',
      'packages/core/tasks/src/rules.ts',
    ]
    expect(splitChangedFiles(files, WORKSPACES)).toEqual({ local: files, leftToCi: [] })
  })

  test('a file of a workspace that no longer exists is still checked here', () => {
    expect(splitChangedFiles(['packages/core/removed/src/index.ts'], WORKSPACES).local).toEqual([
      'packages/core/removed/src/index.ts',
    ])
  })

  test('the lockfile, a root config, a workflow and a scenario are left to CI and never widen the scope', () => {
    const files = ['.github/workflows/ci.yml', 'CHANGELOG.md', 'bun.lock', 'test-cases/tasks/admin-tasks.md']
    expect(splitChangedFiles(files, WORKSPACES)).toEqual({ local: [], leftToCi: files })
  })

  test('a folder that only shares the start of a workspace name is outside it', () => {
    expect(splitChangedFiles(['packages/config-old/index.ts'], WORKSPACES).local).toEqual([])
  })

  test('a document outside every workspace is neither checked here nor left to CI', () => {
    const files = [
      'AGENTS.md',
      'README.md',
      'docs/guidelines/ci.md',
      'docs/diagram.svg',
      'packages/core/AGENTS.md',
      'test-cases/README.md',
    ]
    expect(splitChangedFiles(files, WORKSPACES)).toEqual({ local: [], leftToCi: [] })
  })

  test('a file listed twice counts once', () => {
    expect(splitChangedFiles(['bun.lock', 'apps/api/a.ts', 'bun.lock', 'apps/api/a.ts'], WORKSPACES)).toEqual({
      local: ['apps/api/a.ts'],
      leftToCi: ['bun.lock'],
    })
  })
})

test('pathsOf keeps the spaces and line breaks of a path', () => {
  expect(pathsOf('a b.ts\0c\nd.ts\0')).toEqual(['a b.ts', 'c\nd.ts'])
  expect(pathsOf('')).toEqual([])
})

test('moon receives the files as a JSON object', () => {
  expect(JSON.parse(moonInput(['apps/api/a.ts', 'a "b".ts']))).toEqual({ files: ['apps/api/a.ts', 'a "b".ts'] })
})

describe('leftToCiLine', () => {
  test('there is no line without a file', () => {
    expect(leftToCiLine([])).toBeUndefined()
  })

  test('up to five files are all named', () => {
    expect(leftToCiLine(['a', 'b', 'c', 'd', 'e'])).toBe('Left to CI, outside every workspace: a, b, c, d, e')
  })

  test('a longer list is cut with the count of the others', () => {
    expect(leftToCiLine(['a', 'b', 'c', 'd', 'e', 'f', 'g'])).toBe(
      'Left to CI, outside every workspace: a, b, c, d, e and 2 more',
    )
  })
})
