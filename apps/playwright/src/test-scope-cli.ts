import { mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  countReport,
  listScopes,
  type PlaywrightReport,
  readScopes,
  type Scope,
  scopesToRun,
  type StepResult,
  table,
  WORKSPACE,
} from './test-scope'

/**
 * `bun run test:e2e:scope <scope> [--deps] [--list]`: runs the browser specs of one folder under `src` while it is
 * being written, and prints the indicators of each step. The whole suite stays with `bun run test:e2e` and CI.
 *
 * - `--deps` adds the scopes the map (`scopes.json`) declares as dependents, and theirs.
 * - `--list` lists what the scope selects without starting a server or a browser.
 */
const REPOSITORY_ROOT = join(WORKSPACE, '..', '..')
const USAGE = 'usage: bun run test:e2e:scope <scope> [--deps] [--list]'

const args = process.argv.slice(2)
const flags = new Set(args.filter((arg) => arg.startsWith('--')))
const names = args.filter((arg) => !arg.startsWith('--'))
const unknown = [...flags].filter((flag) => flag !== '--deps' && flag !== '--list')

if (names.length !== 1 || unknown.length > 0) {
  console.error(unknown.length > 0 ? `unknown flag: ${unknown.join(', ')}\n${USAGE}` : USAGE)
  console.error(`scopes: ${listScopes().join(', ')}`)
  process.exit(2)
}

const name = names[0] as string
const listOnly = flags.has('--list')

let scopes: Scope[]
try {
  scopes = scopesToRun(await readScopes(), name, flags.has('--deps'))
} catch (error) {
  console.error((error as Error).message)
  console.error(`scopes: ${listScopes().join(', ')}`)
  process.exit(2)
}

const plainEnv = { ...process.env, FORCE_COLOR: '0', NO_COLOR: '1' }

const timed = async (run: () => Promise<Omit<StepResult, 'seconds'>>): Promise<StepResult> => {
  const start = performance.now()
  const result = await run()
  return { ...result, seconds: (performance.now() - start) / 1000 }
}

const dirs = scopes.map((scope) => `apps/playwright/${scope.dir}`)
const specs = scopes.flatMap((scope) => scope.specs)

const format = () =>
  timed(async () => {
    const run = Bun.spawn(['bun', 'fmt', '--check', ...dirs], { cwd: REPOSITORY_ROOT, env: plainEnv })
    return { step: 'format', status: (await run.exited) === 0 ? 'ok' : 'failed', counts: { files: specs.length } }
  })

const reportDir = process.env.TC96_TEST_SCOPE_DIR ?? join(tmpdir(), 'tc96-test-scope')
const reportFile = join(reportDir, `${name.replaceAll('/', '-')}-${Date.now()}.json`)

/**
 * One Playwright process, one worker, the `chromium` project only: its `setup` dependency (the saved session) and that
 * project's teardown run with it, whatever the filter.
 */
const playwright = () => {
  const step = listOnly ? 'list' : 'e2e'
  // An empty filter list runs the whole suite: a scope with no spec skips the step instead.
  if (specs.length === 0) return Promise.resolve<StepResult>({ step, seconds: 0, status: 'skipped', note: 'no spec' })
  return timed(async () => {
    mkdirSync(reportDir, { recursive: true })
    const command = ['bun', '--bun', '--env-file=.env', 'playwright', 'test', '--project=chromium', '--workers=1']
    if (listOnly) command.push('--list')
    command.push('--reporter=list,json', ...scopes.map((scope) => scope.filter))
    const run = Bun.spawn(command, {
      cwd: WORKSPACE,
      env: { ...plainEnv, PLAYWRIGHT_JSON_OUTPUT_FILE: reportFile },
      stdout: 'inherit',
      stderr: 'inherit',
    })
    const exitCode = await run.exited
    const report = Bun.file(reportFile)
    if (!(await report.exists()))
      return { step, status: 'failed', note: `Playwright exited ${exitCode} with no report` }
    const counts = countReport((await report.json()) as PlaywrightReport)
    return {
      step,
      status: exitCode === 0 ? 'ok' : 'failed',
      counts: listOnly ? { files: counts.files, tests: counts.tests } : counts,
      note: `report ${reportFile}`,
    }
  })
}

const results = [await format(), await playwright()]

console.log(`\nscope ${scopes.map((scope) => scope.name).join(' + ')}${listOnly ? ' (list only)' : ''}`)
console.log(table(results))
const resultsFile = reportFile.replace(/\.json$/, '.steps.json')
mkdirSync(reportDir, { recursive: true })
writeFileSync(resultsFile, JSON.stringify({ scopes: scopes.map((scope) => scope.name), listOnly, results }, null, 2))
process.exit(results.some((result) => result.status === 'failed') ? 1 : 0)
