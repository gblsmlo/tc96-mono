import { existsSync, statSync } from 'node:fs'
import { join } from 'node:path'

/** The workspace of the browser suite (`apps/playwright`), where Playwright runs and the scope paths start. */
export const WORKSPACE = join(import.meta.dirname, '..')

/** The folder that holds the specs, relative to the workspace; a scope is one folder under it. */
export const E2E_ROOT = 'src/e2e'

/** The map of what a folder name cannot say: only the dependents of a scope. */
export const SCOPES_FILE = join(WORKSPACE, 'scopes.json')

/**
 * One map entry. `dependents` are the scopes whose journeys go through this one at runtime (a spec that signs in
 * through the web depends on `auth`): `--deps` runs them too, and theirs.
 */
export type ScopeEntry = { dependents?: string[] }

export type ScopeMap = Record<string, ScopeEntry>

/** A scope resolved from its folder name: its folder, the Playwright filter that selects it, its specs. */
export type Scope = {
  name: string
  dir: string
  filter: string
  specs: string[]
  dependents: string[]
}

/** Lowercase segments of letters, digits, `-` and `_`, separated by `/`: no `..`, no leading or trailing slash. */
const SCOPE_NAME = /^[a-z0-9_-]+(\/[a-z0-9_-]+)*$/

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Reads the map; a missing file is an empty map, since every scope derives from its folder. */
export const readScopes = async (file = SCOPES_FILE): Promise<ScopeMap> =>
  existsSync(file) ? ((await Bun.file(file).json()) as ScopeMap) : {}

/** The `*.e2e.ts` files under a workspace-relative folder, nested folders included, sorted. */
export const specsUnder = (dir: string, workspace = WORKSPACE) =>
  [...new Bun.Glob('**/*.e2e.ts').scanSync({ cwd: join(workspace, dir) })].map((file) => `${dir}/${file}`).sort()

/**
 * Derives a scope from its folder under `src/e2e`: `auth` is `src/e2e/auth/` and every spec below it. Playwright reads
 * each positional argument as a regular expression and matches it anywhere in the spec's absolute path, so the filter
 * is escaped and ends in `/`: `src/e2e/auth` would also select `auth.setup.e2e.ts` and a sibling `auth-admin/`.
 * Throws when the name is not a folder there.
 */
export const resolveScope = (map: ScopeMap, name: string, workspace = WORKSPACE): Scope => {
  if (!SCOPE_NAME.test(name)) throw new Error(`"${name}" is not a scope name: a folder under ${E2E_ROOT}, as "auth"`)
  const dir = `${E2E_ROOT}/${name}`
  const path = join(workspace, dir)
  if (!existsSync(path) || !statSync(path).isDirectory()) {
    throw new Error(`"${name}" is not a scope: ${dir} is not a folder`)
  }
  return {
    name,
    dir,
    filter: `${escapeRegExp(dir)}/`,
    specs: specsUnder(dir, workspace),
    dependents: map[name]?.dependents ?? [],
  }
}

export const isScope = (map: ScopeMap, name: string, workspace = WORKSPACE) => {
  try {
    resolveScope(map, name, workspace)
    return true
  } catch {
    return false
  }
}

/** The scopes under `src/e2e` (one per folder that holds a spec, nested folders included), sorted. */
export const listScopes = (workspace = WORKSPACE) => {
  const names = new Set<string>()
  for (const spec of specsUnder(E2E_ROOT, workspace)) {
    const segments = spec
      .slice(E2E_ROOT.length + 1)
      .split('/')
      .slice(0, -1)
    for (let depth = 1; depth <= segments.length; depth++) names.add(segments.slice(0, depth).join('/'))
  }
  return [...names].sort()
}

/**
 * The scope and, with `deps`, its dependents and theirs, breadth first; a cycle stops at the scope already seen.
 * A dependent that is not a folder throws, as the map test does.
 */
export const scopesToRun = (map: ScopeMap, name: string, deps: boolean, workspace = WORKSPACE): Scope[] => {
  const seen = new Set<string>([name])
  const queue = [name]
  const scopes: Scope[] = []
  while (queue.length > 0) {
    const scope = resolveScope(map, queue.shift() as string, workspace)
    scopes.push(scope)
    if (!deps) break
    for (const dependent of scope.dependents) {
      if (seen.has(dependent)) continue
      seen.add(dependent)
      queue.push(dependent)
    }
  }
  return scopes
}

type ReportTest = { status: 'expected' | 'unexpected' | 'flaky' | 'skipped'; results: unknown[] }
type ReportSpec = { file: string; tests: ReportTest[] }
type ReportSuite = { specs?: ReportSpec[]; suites?: ReportSuite[] }

/** The part of Playwright's JSON report the indicators read. */
export type PlaywrightReport = { suites: ReportSuite[] }

export type StepCounts = { files: number; tests: number; passed: number; failed: number; skipped: number }

const specsOf = (suites: ReportSuite[] = []): ReportSpec[] =>
  suites.flatMap((suite) => [...(suite.specs ?? []), ...specsOf(suite.suites)])

/**
 * The indicators of a Playwright run from its JSON report. A flaky test passed on a retry, so it counts as passed (the
 * suite runs with no retries). `--list` writes every test as skipped with no result: only `files` and `tests` mean
 * something then.
 */
export const countReport = (report: PlaywrightReport): StepCounts => {
  const specs = specsOf(report.suites)
  const tests = specs.flatMap((spec) => spec.tests)
  return {
    files: new Set(specs.map((spec) => spec.file)).size,
    tests: tests.length,
    passed: tests.filter((test) => test.status === 'expected' || test.status === 'flaky').length,
    failed: tests.filter((test) => test.status === 'unexpected').length,
    skipped: tests.filter((test) => test.status === 'skipped').length,
  }
}

/** One row of the indicators table. `counts` is partial when a step reports less (`--list`, the format check). */
export type StepResult = {
  step: string
  seconds: number
  status: 'ok' | 'failed' | 'skipped'
  counts?: Partial<StepCounts>
  note?: string
}

const COLUMNS = ['step', 'time', 'ok', 'files', 'tests', 'passed', 'failed', 'skipped'] as const

/** The indicators table: one row per step and a total, every column padded to its widest cell. */
export const table = (results: StepResult[]) => {
  const cell = (value: number | undefined) => (value === undefined ? '' : String(value))
  const rows = results.map((result) => [
    result.step,
    result.status === 'skipped' ? '' : `${result.seconds.toFixed(1)}s`,
    result.status === 'ok' ? 'yes' : result.status === 'failed' ? 'no' : 'skip',
    cell(result.counts?.files),
    cell(result.counts?.tests),
    cell(result.counts?.passed),
    cell(result.counts?.failed),
    cell(result.counts?.skipped),
  ])
  const total = results.reduce((sum, result) => sum + result.seconds, 0)
  rows.push([
    'TOTAL',
    `${total.toFixed(1)}s`,
    results.some((r) => r.status === 'failed') ? 'no' : 'yes',
    '',
    '',
    '',
    '',
    '',
  ])
  const all = [[...COLUMNS], ...rows]
  const widths = COLUMNS.map((_, column) => Math.max(...all.map((row) => row[column]!.length)))
  const lines = all.map((row) =>
    row
      .map((value, column) => value.padEnd(widths[column]!))
      .join('  ')
      .trimEnd(),
  )
  const notes = results.filter((r) => r.note).map((r) => `${r.step}: ${r.note}`)
  return [...lines, ...notes].join('\n')
}
