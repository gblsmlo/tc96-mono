import { appendFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { type CliIo, DEFAULT_BASE, gitChangedFiles, main as affectedMain, type Run } from './cli'
import { parseConfig, type Plan, planJobs } from './plan'
import { parseReviewConfig, REVIEW_DIR, routeReview } from './review'
import { readWorkspaces } from './select'

/**
 * The CI entry of `@tc96/affected-tests`, the same on a dev machine and on GitHub Actions:
 *   ci.ts plan  [--base <ref>] [--event <name>] [--draft true|false] [--github-output]
 *   ci.ts unit  --scope all|affected|none [--base <ref>]
 *   ci.ts local [--base <ref>]
 *   ci.ts review --label <review:kind> --pr <number> --repository <owner/repo> [--base <ref>] [--github-output]
 *   ci.ts review-labels
 * `plan` prints which jobs a change runs; `unit` runs the unit tests of a scope; `local` runs, in order, every job the
 * plan of the current change selects, so a workflow can be proven before it is pushed. `review` decides whether a
 * label starts an agent review and with which prompt and model; `review-labels` creates or updates the review labels
 * on GitHub through the `gh` CLI.
 */
export const CI_USAGE = [
  'Usage: bun packages/tooling/affected-tests/src/ci.ts plan [--base <ref>] [--event <name>] [--draft true|false] [--github-output]',
  '       bun packages/tooling/affected-tests/src/ci.ts unit --scope all|affected|none [--base <ref>]',
  '       bun packages/tooling/affected-tests/src/ci.ts local [--base <ref>]',
  '       bun packages/tooling/affected-tests/src/ci.ts review --label <review:kind> --pr <number> --repository <owner/repo> [--base <ref>] [--github-output]',
  '       bun packages/tooling/affected-tests/src/ci.ts review-labels',
].join('\n')

export const CONFIG_PATH = '.github/ci/plan.json'
export const REVIEW_CONFIG_PATH = `${REVIEW_DIR}/reviews.json`

export type CiIo = CliIo & {
  readConfig: (root: string) => Promise<unknown>
  readReviewConfig: (root: string) => Promise<unknown>
  /** The file GitHub Actions reads step outputs from (`GITHUB_OUTPUT`), when the run is on Actions. */
  githubOutput: string | undefined
  appendOutput: (path: string, text: string) => Promise<void>
}

type Args = {
  base: string
  event: string
  draft: boolean
  scope?: string
  label?: string
  pr?: string
  repository?: string
  githubOutput: boolean
}

const VALUE_FLAGS = ['--base', '--event', '--draft', '--scope', '--label', '--pr', '--repository'] as const

const parseArgs = (args: string[]): Args | string => {
  const parsed: Args = { base: DEFAULT_BASE, event: 'pull_request', draft: false, githubOutput: false }
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]!
    if (arg === '--github-output') {
      parsed.githubOutput = true
      continue
    }
    if (!(VALUE_FLAGS as readonly string[]).includes(arg)) return `unknown argument: ${arg}`
    const value = args[++i]
    if (value === undefined || value.startsWith('--')) return `${arg} needs a value`
    if (arg === '--base') parsed.base = value
    else if (arg === '--event') parsed.event = value
    else if (arg === '--scope') parsed.scope = value
    else if (arg === '--label') parsed.label = value
    else if (arg === '--pr') parsed.pr = value
    else if (arg === '--repository') parsed.repository = value
    else if (value === 'true' || value === 'false') parsed.draft = value === 'true'
    else return '--draft takes true or false'
  }
  return parsed
}

const computePlan = async (args: Args, io: CiIo): Promise<Plan | number> => {
  const config = parseConfig(await io.readConfig(io.root))
  if (typeof config === 'string') {
    io.error(`${CONFIG_PATH}: ${config}`)
    return 1
  }
  const files = await io.changedFiles(args.base, io.root)
  if (!Array.isArray(files)) {
    io.error(`cannot list the change against ${args.base}: ${files.error}`)
    return 2
  }
  return planJobs({ files, event: args.event, draft: args.draft }, await io.workspaces(io.root), config)
}

/** Runs each command even after one fails, so every failure shows, and returns the first non-zero exit code. */
const runAll = async (commands: string[][], run: Run, root: string): Promise<number> => {
  let exitCode = 0
  for (const command of commands) {
    const code = await run(command, root)
    if (exitCode === 0) exitCode = code
  }
  return exitCode
}

const plan = async (args: Args, io: CiIo): Promise<number> => {
  const result = await computePlan(args, io)
  if (typeof result === 'number') return result
  io.log(JSON.stringify(result))
  if (!args.githubOutput) return 0
  return writeOutputs(io, { jobs: JSON.stringify(result.jobs), scope: result.scope })
}

const unit = async (args: Args, io: CiIo): Promise<number> => {
  if (args.scope === 'all')
    return runAll(
      [
        ['bun', 'run', 'test'],
        ['bun', 'run', 'test:tooling'],
      ],
      io.run,
      io.root,
    )
  if (args.scope === 'affected') return affectedMain(['--base', args.base], io)
  if (args.scope === 'none') {
    io.log('no unit test for this change')
    return 0
  }
  io.error('unit needs --scope all, affected or none')
  return 1
}

const local = async (args: Args, io: CiIo): Promise<number> => {
  const result = await computePlan(args, io)
  if (typeof result === 'number') return result
  io.log(`plan: ${result.jobs.join(', ')} (unit ${result.scope}; ${result.reason})`)
  const outcomes: string[] = []
  let exitCode = 0
  for (const job of result.jobs) {
    const command =
      job === 'unit'
        ? ['bun', 'run', 'ci:unit', '--scope', result.scope, '--base', args.base]
        : ['bun', 'run', `ci:${job}`]
    const code = await io.run(command, io.root)
    outcomes.push(`${job}: ${code === 0 ? 'passed' : `failed (exit ${code})`}`)
    if (exitCode === 0) exitCode = code
  }
  for (const line of outcomes) io.log(line)
  return exitCode
}

const readReviewConfig = async (io: CiIo) => {
  const config = parseReviewConfig(await io.readReviewConfig(io.root))
  if (typeof config === 'string') io.error(`${REVIEW_CONFIG_PATH}: ${config}`)
  return config
}

const writeOutputs = async (io: CiIo, outputs: Record<string, string | number | boolean>): Promise<number> => {
  if (!io.githubOutput) {
    io.error('--github-output needs GITHUB_OUTPUT, which only GitHub Actions sets')
    return 1
  }
  if (Object.values(outputs).some((value) => /[\r\n]/.test(String(value)))) {
    io.error('a step output cannot hold a line break')
    return 1
  }
  const text = Object.entries(outputs)
    .map(([key, value]) => `${key}=${value}\n`)
    .join('')
  await io.appendOutput(io.githubOutput, text)
  return 0
}

const review = async (args: Args, io: CiIo): Promise<number> => {
  const pr = Number(args.pr)
  if (!args.label || !args.repository || !Number.isInteger(pr) || pr < 1) {
    io.error('review needs --label, --pr <number> and --repository <owner/repo>')
    return 1
  }
  const config = await readReviewConfig(io)
  if (typeof config === 'string') return 1
  const files = await io.changedFiles(args.base, io.root)
  if (!Array.isArray(files)) {
    io.error(`cannot list the change against ${args.base}: ${files.error}`)
    return 2
  }
  const route = routeReview({ label: args.label, files, repository: args.repository, pr }, config)
  io.log(JSON.stringify(route))
  if (!args.githubOutput) return 0
  return writeOutputs(
    io,
    route.run
      ? { run: true, prompt: route.prompt, model: route.model, max_turns: route.maxTurns }
      : { run: false, reason: route.reason },
  )
}

const LABEL_COLOR = '5319e7'

const reviewLabels = async (_args: Args, io: CiIo): Promise<number> => {
  const config = await readReviewConfig(io)
  if (typeof config === 'string') return 1
  const commands = Object.entries(config.labels).map(([label, kind]) => [
    'gh',
    'label',
    'create',
    label,
    '--force',
    '--color',
    LABEL_COLOR,
    '--description',
    `Agent review (${kind.model}); removed once it has run`,
  ])
  return runAll(commands, io.run, io.root)
}

const COMMANDS = { plan, unit, local, review, 'review-labels': reviewLabels } as const

/** Exit codes: the jobs' own; 1 for bad arguments or a bad config; 2 when git cannot list the change. */
export const ciMain = async (args: string[], io: CiIo): Promise<number> => {
  const [name, ...rest] = args
  const command = name !== undefined && Object.hasOwn(COMMANDS, name) ? COMMANDS[name as keyof typeof COMMANDS] : null
  const parsed = parseArgs(rest)
  if (!command || typeof parsed === 'string') {
    if (typeof parsed === 'string') io.error(parsed)
    io.error(CI_USAGE)
    return 1
  }
  return command(parsed, io)
}

const spawnRun: Run = async (command, cwd) => Bun.spawn(command, { cwd, stdout: 'inherit', stderr: 'inherit' }).exited

if (import.meta.main)
  process.exit(
    await ciMain(Bun.argv.slice(2), {
      root: resolve(import.meta.dir, '../../../..'),
      log: console.log,
      error: console.error,
      run: spawnRun,
      changedFiles: gitChangedFiles,
      workspaces: readWorkspaces,
      readConfig: (root) => Bun.file(join(root, CONFIG_PATH)).json(),
      readReviewConfig: (root) => Bun.file(join(root, REVIEW_CONFIG_PATH)).json(),
      githubOutput: process.env.GITHUB_OUTPUT,
      appendOutput: appendFile,
    }),
  )
