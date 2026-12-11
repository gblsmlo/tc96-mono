import { describe, expect, test } from 'bun:test'
import { CI_USAGE, type CiIo, ciMain, CORE_JOBS, REPOSITORY_WIDE, type Workspace } from '../src'

const WORKSPACES: Workspace[] = [
  { dir: 'apps/admin', name: '@tc96/admin' },
  { dir: 'packages/core/tasks', name: '@tc96/tasks' },
]

type Setup = {
  files?: string[] | { error: string }
  config?: unknown
  githubOutput?: string
  exitCodes?: number[]
}

const io = ({
  files = [],
  config = { jobs: { 'env-leak': ['apps/admin/**'] } },
  githubOutput,
  exitCodes = [],
}: Setup) => {
  const out: string[] = []
  const err: string[] = []
  const runs: string[][] = []
  const bases: string[] = []
  const outputs: { path: string; text: string }[] = []
  const cli: CiIo = {
    root: '/repo',
    log: (line) => out.push(line),
    error: (line) => err.push(line),
    run: async (command) => {
      runs.push(command)
      return exitCodes[runs.length - 1] ?? 0
    },
    changedFiles: async (base) => {
      bases.push(base)
      return files
    },
    workspaces: async () => WORKSPACES,
    readConfig: async () => config,
    githubOutput,
    appendOutput: async (path, text) => {
      outputs.push({ path, text })
    },
  }
  return { cli, out, err, runs, bases, outputs }
}

describe('ci plan', () => {
  test('prints the plan of the change against the base', async () => {
    const t = io({ files: ['apps/admin/src/app.tsx'] })
    expect(await ciMain(['plan', '--base', 'origin/main'], t.cli)).toBe(0)
    expect(t.bases).toEqual(['origin/main'])
    expect(JSON.parse(t.out[0]!)).toEqual({
      jobs: [...CORE_JOBS, 'env-leak'],
      scope: 'affected',
      reason: 'touched @tc96/admin',
    })
  })

  test('writes the jobs and the scope as step outputs on GitHub Actions', async () => {
    const t = io({ files: ['README.md'], githubOutput: '/runner/output' })
    expect(await ciMain(['plan', '--event', 'push', '--github-output'], t.cli)).toBe(0)
    expect(t.outputs).toEqual([
      { path: '/runner/output', text: `jobs=${JSON.stringify([...CORE_JOBS, 'env-leak'])}\nscope=all\n` },
    ])
  })

  test('a draft pull request plans the format check only', async () => {
    const t = io({ files: ['bun.lock'] })
    expect(await ciMain(['plan', '--draft', 'true'], t.cli)).toBe(0)
    expect(JSON.parse(t.out[0]!)).toMatchObject({ jobs: ['static'], scope: 'none' })
  })

  test('--github-output outside GitHub Actions fails instead of writing nowhere', async () => {
    const t = io({})
    expect(await ciMain(['plan', '--github-output'], t.cli)).toBe(1)
    expect(t.err).toEqual(['--github-output needs GITHUB_OUTPUT, which only GitHub Actions sets'])
  })

  test('a broken config names the file and the problem', async () => {
    const t = io({ config: { jobs: { static: ['**'] } } })
    expect(await ciMain(['plan'], t.cli)).toBe(1)
    expect(t.err).toEqual(['.github/ci/plan.json: "static" is a core job and runs on its own'])
  })

  test('exits 2 when git cannot list the change', async () => {
    const t = io({ files: { error: 'unknown revision' } })
    expect(await ciMain(['plan', '--base', 'nope'], t.cli)).toBe(2)
    expect(t.err).toEqual(['cannot list the change against nope: unknown revision'])
  })
})

describe('ci unit', () => {
  test('scope all runs the workspace tests and the tooling tests, and reports the first failure', async () => {
    const t = io({ exitCodes: [1, 0] })
    expect(await ciMain(['unit', '--scope', 'all'], t.cli)).toBe(1)
    expect(t.runs).toEqual([
      ['bun', 'run', 'test'],
      ['bun', 'run', 'test:tooling'],
    ])
  })

  test('scope affected runs only the tests of the change against the base', async () => {
    const t = io({ files: ['packages/core/tasks/src/rules.ts'] })
    expect(await ciMain(['unit', '--scope', 'affected', '--base', 'origin/main'], t.cli)).toBe(0)
    expect(t.bases).toEqual(['origin/main'])
    expect(t.runs).toEqual([
      [
        'bun',
        'run',
        '--parallel',
        '--no-exit-on-error',
        '--filter',
        '...@tc96/tasks',
        ...REPOSITORY_WIDE.flatMap((name) => ['--filter', name]),
        'test',
      ],
    ])
  })

  test('scope none runs nothing', async () => {
    const t = io({})
    expect(await ciMain(['unit', '--scope', 'none'], t.cli)).toBe(0)
    expect(t.runs).toEqual([])
  })

  test('refuses a missing or unknown scope', async () => {
    for (const args of [['unit'], ['unit', '--scope', 'some']]) {
      const t = io({})
      expect(await ciMain(args, t.cli)).toBe(1)
      expect(t.err).toEqual(['unit needs --scope all, affected or none'])
    }
  })
})

describe('ci typecheck', () => {
  test('scope all checks the types of every workspace', async () => {
    const t = io({ exitCodes: [2] })
    expect(await ciMain(['typecheck', '--scope', 'all'], t.cli)).toBe(2)
    expect(t.runs).toEqual([['bun', 'run', 'typecheck']])
  })

  test('scope affected checks the changed workspaces with their dependents, against the base', async () => {
    const t = io({ files: ['packages/core/tasks/src/rules.ts'] })
    expect(await ciMain(['typecheck', '--scope', 'affected', '--base', 'origin/main'], t.cli)).toBe(0)
    expect(t.bases).toEqual(['origin/main'])
    expect(t.runs).toEqual([
      [
        'bun',
        'run',
        '--parallel',
        '--no-exit-on-error',
        '--filter',
        '...@tc96/tasks',
        ...REPOSITORY_WIDE.flatMap((name) => ['--filter', name]),
        'typecheck',
      ],
    ])
  })

  test('scope affected with only documents changed checks nothing', async () => {
    const t = io({ files: ['docs/CI.md'] })
    expect(await ciMain(['typecheck', '--scope', 'affected'], t.cli)).toBe(0)
    expect(t.runs).toEqual([])
    expect(t.out).toEqual(['no workspace to typecheck'])
  })

  test('scope none runs nothing', async () => {
    const t = io({})
    expect(await ciMain(['typecheck', '--scope', 'none'], t.cli)).toBe(0)
    expect(t.runs).toEqual([])
  })

  test('exits 2 when git cannot list the change', async () => {
    const t = io({ files: { error: 'unknown revision' } })
    expect(await ciMain(['typecheck', '--scope', 'affected', '--base', 'nope'], t.cli)).toBe(2)
    expect(t.err).toEqual(['cannot list the change against nope: unknown revision'])
  })

  test('refuses a missing or unknown scope', async () => {
    for (const args of [['typecheck'], ['typecheck', '--scope', 'some']]) {
      const t = io({})
      expect(await ciMain(args, t.cli)).toBe(1)
      expect(t.err).toEqual(['typecheck needs --scope all, affected or none'])
    }
  })
})

describe('ci local', () => {
  test('runs every planned job in order through its ci:<job> script', async () => {
    const t = io({ files: ['apps/admin/src/app.tsx'] })
    expect(await ciMain(['local', '--base', 'origin/main'], t.cli)).toBe(0)
    expect(t.runs).toEqual([
      ['bun', 'run', 'ci:static'],
      ['bun', 'run', 'ci:typecheck', '--scope', 'affected', '--base', 'origin/main'],
      ['bun', 'run', 'ci:unit', '--scope', 'affected', '--base', 'origin/main'],
      ['bun', 'run', 'ci:env-leak'],
    ])
    expect(t.out.at(-1)).toBe('env-leak: passed')
  })

  test('keeps going after a failing job and exits with its code', async () => {
    const t = io({ files: ['packages/core/tasks/src/rules.ts'], exitCodes: [0, 2, 0] })
    expect(await ciMain(['local'], t.cli)).toBe(2)
    expect(t.runs).toHaveLength(3)
    expect(t.out.slice(-3)).toEqual(['static: passed', 'typecheck: failed (exit 2)', 'unit: passed'])
  })
})

describe('ci arguments', () => {
  test('an unknown command or flag prints the usage and exits 1', async () => {
    for (const args of [[], ['deploy'], ['plan', '--fast'], ['plan', '--base'], ['plan', '--draft', 'yes']]) {
      const t = io({})
      expect(await ciMain(args, t.cli)).toBe(1)
      expect(t.err.at(-1)).toBe(CI_USAGE)
    }
  })
})
