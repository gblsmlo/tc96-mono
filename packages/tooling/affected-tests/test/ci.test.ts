import { describe, expect, test } from 'bun:test'
import { CI_USAGE, type CiIo, ciMain, CORE_JOBS, REPOSITORY_WIDE, type Workspace } from '../src'

const WORKSPACES: Workspace[] = [
  { dir: 'apps/admin', name: '@tc96/admin' },
  { dir: 'packages/core/tasks', name: '@tc96/tasks' },
]

type Setup = {
  files?: string[] | { error: string }
  config?: unknown
  reviewConfig?: unknown
  githubOutput?: string
  exitCodes?: number[]
}

const REVIEWS = {
  labels: {
    'review:code': { prompt: 'code.md', model: 'claude-sonnet-5-5', maxTurns: 30 },
    'review:frontend': { prompt: 'frontend.md', model: 'claude-sonnet-5-5', maxTurns: 30, paths: ['apps/admin/**'] },
  },
}

const io = ({
  files = [],
  config = { jobs: { 'env-leak': ['apps/admin/**'] } },
  reviewConfig = REVIEWS,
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
    readReviewConfig: async () => reviewConfig,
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

describe('ci local', () => {
  test('runs every planned job in order through its ci:<job> script', async () => {
    const t = io({ files: ['apps/admin/src/app.tsx'] })
    expect(await ciMain(['local', '--base', 'origin/main'], t.cli)).toBe(0)
    expect(t.runs).toEqual([
      ['bun', 'run', 'ci:static'],
      ['bun', 'run', 'ci:typecheck'],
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

describe('ci review', () => {
  const args = (label: string) => ['review', '--label', label, '--pr', '7', '--repository', 'acme/app']

  test('writes the prompt, the model and the turn budget of a review the change asks for', async () => {
    const t = io({ files: ['apps/admin/src/app.tsx'], githubOutput: '/runner/output' })
    expect(await ciMain([...args('review:frontend'), '--base', 'origin/main', '--github-output'], t.cli)).toBe(0)
    expect(t.bases).toEqual(['origin/main'])
    expect(t.outputs).toEqual([
      {
        path: '/runner/output',
        text: [
          'run=true',
          'prompt=REPO: acme/app. PR NUMBER: 7. Read .github/agent-review/prompts/common.md, then .github/agent-review/prompts/frontend.md, and review this pull request as they say.',
          'model=claude-sonnet-5-5',
          'max_turns=30',
          '',
        ].join('\n'),
      },
    ])
  })

  test('writes run=false and the reason when no changed file is under the review paths', async () => {
    const t = io({ files: ['packages/core/tasks/src/rules.ts'], githubOutput: '/runner/output' })
    expect(await ciMain([...args('review:frontend'), '--github-output'], t.cli)).toBe(0)
    expect(t.outputs[0]!.text).toBe(
      'run=false\nreason=review:frontend skipped: no changed file matches apps/admin/**\n',
    )
  })

  test('an unknown label starts nothing', async () => {
    const t = io({ files: ['apps/admin/src/app.tsx'] })
    expect(await ciMain(args('review:everything'), t.cli)).toBe(0)
    expect(JSON.parse(t.out[0]!)).toEqual({
      run: false,
      reason: 'review:everything is not a review label of this repository',
    })
  })

  test('refuses a value that would break out of its output line', async () => {
    const t = io({ files: ['apps/admin/src/app.tsx'], githubOutput: '/runner/output' })
    expect(await ciMain([...args('review:x\nrun=true'), '--github-output'], t.cli)).toBe(1)
    expect(t.outputs).toEqual([])
    expect(t.err).toEqual(['a step output cannot hold a line break'])
  })

  test('needs the label, a pull request number and the repository', async () => {
    for (const bad of [
      ['review', '--pr', '7', '--repository', 'acme/app'],
      ['review', '--label', 'review:code', '--pr', 'seven', '--repository', 'acme/app'],
      ['review', '--label', 'review:code', '--pr', '7'],
    ]) {
      const t = io({})
      expect(await ciMain(bad, t.cli)).toBe(1)
      expect(t.err).toEqual(['review needs --label, --pr <number> and --repository <owner/repo>'])
    }
  })

  test('a broken review config names the file and the problem', async () => {
    const t = io({ reviewConfig: { labels: { bug: {} } } })
    expect(await ciMain(args('review:code'), t.cli)).toBe(1)
    expect(t.err).toEqual(['.github/agent-review/reviews.json: "bug" is not a review label: review:<lowercase name>'])
  })
})

describe('ci review-labels', () => {
  test('creates or updates one label per review through gh', async () => {
    const t = io({})
    expect(await ciMain(['review-labels'], t.cli)).toBe(0)
    expect(t.runs).toEqual(
      ['review:code', 'review:frontend'].map((label) => [
        'gh',
        'label',
        'create',
        label,
        '--force',
        '--color',
        '5319e7',
        '--description',
        'Agent review (claude-sonnet-5-5); removed once it has run',
      ]),
    )
  })
})
