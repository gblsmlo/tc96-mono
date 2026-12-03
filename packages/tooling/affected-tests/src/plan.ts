import { Glob } from 'bun'
import { selectWorkspaces, type Workspace } from './select'

/** The jobs every change that is more than documents runs: format, types and unit tests. */
export const CORE_JOBS = ['static', 'typecheck', 'unit'] as const

/**
 * The jobs a repository adds to its CI, each run only when a changed file matches one of its globs (for example
 * `env-leak` for the client apps). It lives in `.github/ci/plan.json`, so a project born from the template changes its
 * jobs without touching this runner.
 */
export type PlanConfig = { jobs: Record<string, string[]> }

/** What triggered the CI run, as GitHub names it, and whether the pull request is still a draft. */
export type PlanInput = { files: string[]; event: string; draft: boolean }

/**
 * The jobs one CI run executes, and the scope of the unit tests: `all` runs every test, `affected` only those of the
 * changed workspaces and their dependents, `none` runs no unit test.
 */
export type Plan = { jobs: string[]; scope: 'all' | 'affected' | 'none'; reason: string }

const JOB_NAME = /^[a-z][a-z0-9-]*$/

/** Reads `.github/ci/plan.json`, or returns why it is not a valid config. */
export const parseConfig = (raw: unknown): PlanConfig | string => {
  if (typeof raw !== 'object' || raw === null || !('jobs' in raw)) return 'the config needs a "jobs" object'
  const { jobs } = raw as { jobs: unknown }
  if (typeof jobs !== 'object' || jobs === null || Array.isArray(jobs)) return '"jobs" must map a job to its globs'
  for (const [name, globs] of Object.entries(jobs)) {
    if (!JOB_NAME.test(name)) return `"${name}" is not a job name: lowercase letters, digits and hyphens`
    if ((CORE_JOBS as readonly string[]).includes(name)) return `"${name}" is a core job and runs on its own`
    if (!Array.isArray(globs) || globs.length === 0 || !globs.every((glob) => typeof glob === 'string'))
      return `"${name}" needs a non-empty list of globs`
  }
  return { jobs: jobs as Record<string, string[]> }
}

/**
 * Decides what a CI run executes. A push to `main`, a manual run or a schedule runs every job and every test, so the
 * branch everyone builds on is always fully proven. A pull request runs less: a draft only checks the format, a change
 * made only of documents runs nothing else, and a file outside every workspace (the lockfile, a root config, the
 * workflows) runs everything, because nothing ties it to one workspace. Otherwise the core jobs run with the unit
 * tests scoped to the affected workspaces, plus each repository job whose globs match a changed file.
 */
export const planJobs = (input: PlanInput, workspaces: Workspace[], config: PlanConfig): Plan => {
  const repositoryJobs = Object.keys(config.jobs).sort()
  const everything = (reason: string): Plan => ({ jobs: [...CORE_JOBS, ...repositoryJobs], scope: 'all', reason })
  if (input.event !== 'pull_request') return everything(`a ${input.event} runs every job`)
  if (input.draft) return { jobs: ['static'], scope: 'none', reason: 'a draft pull request only checks the format' }
  const selection = selectWorkspaces(input.files, workspaces)
  if (selection.all) return everything('a file outside every workspace changed')
  if (selection.withDependents.length === 0 && selection.alone.length === 0)
    return { jobs: ['static'], scope: 'none', reason: 'only documents changed' }
  const matched = repositoryJobs.filter((job) =>
    config.jobs[job]!.some((pattern) => {
      const glob = new Glob(pattern)
      return input.files.some((file) => glob.match(file))
    }),
  )
  return {
    jobs: [...CORE_JOBS, ...matched],
    scope: 'affected',
    reason: `touched ${selection.withDependents.join(', ') || 'no workspace'}`,
  }
}
