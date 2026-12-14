import { describe, expect, test } from 'bun:test'
import type { CliIo, Workspace } from '@tc96/ci-kit'
import { TYPECHECK_USAGE, typecheckCommand, typecheckMain } from '../src'

const WORKSPACES: Workspace[] = [
  { dir: 'apps/admin', name: '@tc96/admin', dependencies: ['@tc96/tasks'] },
  { dir: 'packages/core/tasks', name: '@tc96/tasks', dependencies: [] },
  { dir: 'packages/tooling/template', name: '@tc96/template', dependencies: [] },
]

const CONFIG = {
  jobs: { workflows: ['.github/**'] },
  readers: { 'CHANGELOG.md': ['@tc96/template'] },
  repositoryWide: ['@tc96/admin'],
}

type Setup = { files?: string[] | { error: string }; config?: unknown; exitCode?: number }

const io = ({ files = [], config = CONFIG, exitCode = 0 }: Setup) => {
  const out: string[] = []
  const err: string[] = []
  const runs: string[][] = []
  const cwds: string[] = []
  const bases: string[] = []
  const cli: CliIo = {
    root: '/repo',
    log: (line) => out.push(line),
    error: (line) => err.push(line),
    run: async (command, cwd) => {
      runs.push(command)
      cwds.push(cwd)
      return exitCode
    },
    changedFiles: async (base) => {
      bases.push(base)
      return files
    },
    workspaces: async () => WORKSPACES,
    readConfig: async () => config,
  }
  return { cli, out, err, runs, cwds, bases }
}

describe('typecheckMain', () => {
  test('scope all checks every workspace from the root and returns the exit code', async () => {
    const t = io({ exitCode: 2 })
    expect(await typecheckMain(['--scope', 'all'], t.cli)).toBe(2)
    expect(t.runs).toEqual([['bun', 'run', 'typecheck']])
    expect(t.cwds).toEqual(['/repo'])
    expect(t.bases).toEqual([])
  })

  test('scope affected checks the changed workspaces with their dependents and the repository-wide ones', async () => {
    const t = io({ files: ['packages/core/tasks/src/rules.ts'] })
    expect(await typecheckMain(['--scope', 'affected', '--base', 'origin/main'], t.cli)).toBe(0)
    expect(t.bases).toEqual(['origin/main'])
    expect(t.runs).toEqual([
      [
        'bun',
        'run',
        '--parallel',
        '--no-exit-on-error',
        '--filter',
        '...@tc96/tasks',
        '--filter',
        '@tc96/admin',
        'typecheck',
      ],
    ])
  })

  test('without arguments it checks the affected workspaces against main, as ci:local runs it', async () => {
    const t = io({ files: ['CHANGELOG.md'] })
    expect(await typecheckMain([], t.cli)).toBe(0)
    expect(t.bases).toEqual(['main'])
    expect(t.runs).toEqual([
      ['bun', 'run', '--parallel', '--no-exit-on-error', '--filter', '@tc96/template', 'typecheck'],
    ])
  })

  test('a file outside every workspace that no rule maps checks every workspace', async () => {
    const t = io({ files: ['bun.lock', 'packages/core/tasks/src/rules.ts'] })
    expect(await typecheckMain(['--scope', 'affected'], t.cli)).toBe(0)
    expect(t.runs).toEqual([['bun', 'run', 'typecheck']])
  })

  test('only documents changed checks nothing', async () => {
    const t = io({ files: ['docs/CI.md', 'README.md'] })
    expect(await typecheckMain(['--scope', 'affected'], t.cli)).toBe(0)
    expect(t.runs).toEqual([])
    expect(t.out).toEqual(['no workspace to typecheck'])
  })

  test('scope none checks nothing and reads no change', async () => {
    const t = io({})
    expect(await typecheckMain(['--scope', 'none'], t.cli)).toBe(0)
    expect(t.runs).toEqual([])
    expect(t.bases).toEqual([])
  })

  test('exits 2 when git cannot list the change', async () => {
    const t = io({ files: { error: 'unknown revision' } })
    expect(await typecheckMain(['--base', 'nope'], t.cli)).toBe(2)
    expect(t.err).toEqual(['cannot list the change against nope: unknown revision'])
  })

  test('exits 1 for a missing or invalid config', async () => {
    const cases: [unknown, string][] = [
      [undefined, 'the file does not exist'],
      [{ jobs: { unit: ['**'] } }, '"unit" is a core job and runs on its own'],
    ]
    for (const [config, reason] of cases) {
      const t = io({ config })
      t.cli.readConfig = async () => config
      expect(await typecheckMain([], t.cli)).toBe(1)
      expect(t.err).toEqual([`.github/ci/plan.json: ${reason}`])
      expect(t.runs).toEqual([])
    }
  })

  test('refuses an unknown scope or flag with the usage', async () => {
    const cases: [string[], string][] = [
      [['--scope', 'some'], 'typecheck needs --scope all, affected or none'],
      [['--scope'], '--scope needs a value'],
      [['--fast'], 'unknown argument: --fast'],
    ]
    for (const [args, reason] of cases) {
      const t = io({})
      expect(await typecheckMain(args, t.cli)).toBe(1)
      expect(t.err).toEqual([reason, TYPECHECK_USAGE])
    }
  })
})

describe('typecheckCommand', () => {
  test('has no command for an empty selection', () => {
    expect(typecheckCommand({ all: false, withDependents: [], alone: [] })).toBeNull()
  })
})
