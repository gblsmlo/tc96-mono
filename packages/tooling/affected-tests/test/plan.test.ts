import { describe, expect, test } from 'bun:test'
import { CORE_JOBS, parseConfig, type PlanConfig, planJobs, type Workspace } from '../src'

const WORKSPACES: Workspace[] = [
  { dir: 'apps/admin', name: '@tc96/admin' },
  { dir: 'apps/api', name: '@tc96/api' },
  { dir: 'packages/core/tasks', name: '@tc96/tasks' },
  { dir: 'packages/infra/database', name: '@tc96/database' },
]

const CONFIG: PlanConfig = {
  jobs: {
    db: ['packages/infra/database/**'],
    'env-leak': ['apps/admin/**', 'apps/web/**'],
    workflows: ['.github/**'],
  },
}

const ALL_JOBS = [...CORE_JOBS, 'db', 'env-leak', 'workflows']

const pr = (files: string[], draft = false) => planJobs({ files, event: 'pull_request', draft }, WORKSPACES, CONFIG)

describe('planJobs on a pull request', () => {
  test('UC1: a change made only of documents checks the format and runs no test', () => {
    expect(pr(['docs/ARCHITECTURE.md', '.specs/adr/0012-ci.md', 'README.md'])).toMatchObject({
      jobs: ['static'],
      scope: 'none',
    })
  })

  test('UC2: a draft only checks the format, whatever it touches', () => {
    expect(pr(['bun.lock', 'packages/core/tasks/src/rules.ts'], true)).toMatchObject({
      jobs: ['static'],
      scope: 'none',
    })
  })

  test('UC3: a change in one domain package runs the core jobs on the affected tests, and no repository job', () => {
    expect(pr(['packages/core/tasks/src/rules.ts'])).toEqual({
      jobs: [...CORE_JOBS],
      scope: 'affected',
      reason: 'touched @tc96/tasks',
    })
  })

  test('UC4: a change under a repository job glob adds that job', () => {
    expect(pr(['packages/infra/database/src/schemas/tasks.ts']).jobs).toEqual([...CORE_JOBS, 'db'])
  })

  test('UC5: a change in a client app adds env-leak and nothing else', () => {
    expect(pr(['apps/admin/src/routes/tasks.tsx'])).toMatchObject({
      jobs: [...CORE_JOBS, 'env-leak'],
      scope: 'affected',
    })
  })

  test('UC6: the lockfile, a root config or a workflow runs every job and every test', () => {
    for (const file of ['bun.lock', 'bunfig.toml', 'package.json', '.github/workflows/ci.yml'])
      expect(pr([file])).toMatchObject({ jobs: ALL_JOBS, scope: 'all' })
  })

  test('a document beside code does not widen the plan', () => {
    expect(pr(['docs/TESTING.md', 'packages/core/tasks/src/rules.ts'])).toMatchObject({
      jobs: [...CORE_JOBS],
      scope: 'affected',
    })
  })

  test('a root file a workspace test reads runs the core jobs, not everything', () => {
    expect(pr(['CHANGELOG.md'])).toMatchObject({ jobs: [...CORE_JOBS], scope: 'affected' })
  })

  test('an empty change only checks the format', () => {
    expect(pr([])).toMatchObject({ jobs: ['static'], scope: 'none' })
  })
})

describe('planJobs outside a pull request', () => {
  test('UC7: a push to main runs every job and every test, even for a document', () => {
    expect(planJobs({ files: ['README.md'], event: 'push', draft: false }, WORKSPACES, CONFIG)).toEqual({
      jobs: ALL_JOBS,
      scope: 'all',
      reason: 'a push runs every job',
    })
  })

  test('a manual run, a schedule and a merge group run everything too', () => {
    for (const event of ['workflow_dispatch', 'schedule', 'merge_group'])
      expect(planJobs({ files: [], event, draft: false }, WORKSPACES, CONFIG)).toMatchObject({
        jobs: ALL_JOBS,
        scope: 'all',
      })
  })
})

describe('parseConfig', () => {
  test('accepts jobs mapped to globs', () => {
    expect(parseConfig({ jobs: { 'env-leak': ['apps/admin/**'] } })).toEqual({
      jobs: { 'env-leak': ['apps/admin/**'] },
    })
  })

  test('accepts a repository with no job of its own', () => {
    expect(parseConfig({ jobs: {} })).toEqual({ jobs: {} })
  })

  test('refuses a config without jobs', () => {
    expect(parseConfig({})).toBe('the config needs a "jobs" object')
    expect(parseConfig(null)).toBe('the config needs a "jobs" object')
    expect(parseConfig({ jobs: [] })).toBe('"jobs" must map a job to its globs')
  })

  test('refuses a job that would shadow a core job', () => {
    expect(parseConfig({ jobs: { unit: ['**'] } })).toBe('"unit" is a core job and runs on its own')
  })

  test('refuses a name a workflow cannot call as ci:<name>', () => {
    expect(parseConfig({ jobs: { 'Env Leak': ['apps/**'] } })).toBe(
      '"Env Leak" is not a job name: lowercase letters, digits and hyphens',
    )
  })

  test('refuses a job with no glob, or a glob that is not text', () => {
    expect(parseConfig({ jobs: { db: [] } })).toBe('"db" needs a non-empty list of globs')
    expect(parseConfig({ jobs: { db: [1] } })).toBe('"db" needs a non-empty list of globs')
  })
})
