import { existsSync, readFileSync } from 'node:fs'
import { isAbsolute, join, resolve } from 'node:path'
import { compareVersions, isVersion, latestEntry, parseChangelog } from './changelog'
import { copyEnvExamples, prepareEnvFiles, randomSecret } from './env-files'
import {
  filesToRename,
  normalizeScope,
  renameScope,
  scopeProblem,
  TEMPLATE_SCOPE,
  upstreamScopesOf,
  workspaceScopesOf,
} from './rename'

/**
 * The entry of `@tc96/template` (item 9 of TPL-01), run by its file path from the repository root:
 *   bun packages/tooling/template/src/cli.ts init <scope> [--skip-db]   start a project from the template
 *   bun packages/tooling/template/src/cli.ts env                                 copy every .env.example to .env
 *   bun packages/tooling/template/src/cli.ts check [--changelog <path or url>]   the drift check
 * The commands it runs (`bun install`, docker, the migrations) go through `run`, the changelog through `readSource`,
 * so a test drives both without a network, a container or an install.
 */

export const USAGE = [
  'Usage: bun packages/tooling/template/src/cli.ts init <scope> [--skip-db]',
  '       bun packages/tooling/template/src/cli.ts env',
  '       bun packages/tooling/template/src/cli.ts check [--changelog <path or url>]',
].join('\n')

/** The version file of a project (item 9 of TPL-01): the template it was born from, and that template's version. */
export const VERSION_FILE = '.tc96-template.json'
export const CHANGELOG_ENV = 'TC96_TEMPLATE_CHANGELOG'

/** Runs a command in `cwd`, its output passed through, and resolves to its exit code (127: not found). */
export type Run = (command: string[], cwd: string) => Promise<number>

export type CliIo = {
  root: string
  log: (line: string) => void
  error: (line: string) => void
  run: Run
  /** Reads the template's changelog from a path (relative to `root`) or an `http(s)` URL. */
  readSource: (location: string) => Promise<string>
  env: Record<string, string | undefined>
  secret: () => string
}

/** The positional arguments, or the first problem with the flags (an unknown one, a value missing). */
const parseArgs = (
  args: string[],
  flags: { boolean?: string[]; valued?: string[] },
): { positional: string[]; values: Record<string, string>; present: Set<string> } | string => {
  const positional: string[] = []
  const values: Record<string, string> = {}
  const present = new Set<string>()
  for (let i = 0; i < args.length; i++) {
    const arg = args[i] ?? ''
    if (!arg.startsWith('--')) positional.push(arg)
    else if (flags.boolean?.includes(arg)) present.add(arg)
    else if (flags.valued?.includes(arg)) {
      const value = args[i + 1]
      if (value === undefined || value.startsWith('--')) return `${arg} needs a value`
      values[arg] = value
      i++
    } else return `unknown flag ${arg}`
  }
  return { positional, values, present }
}

/**
 * The steps of `init` after the rename, in order. A failure names its step and lists what is still to run: the failed
 * step and every one after it (`init` is idempotent, so running it again also works).
 */
type Step = { name: string; command: string[] | null; hint?: string }

const stepsOf = (scope: string): Step[] => [
  { name: 'install', command: ['bun', 'install'] },
  { name: 'lint:generate', command: ['bun', 'run', 'lint:generate'] },
  {
    name: 'env',
    command: null,
    hint: `bun run template:init ${scope} --skip-db   # the .env files, never over an existing one`,
  },
  // The `db` service has a healthcheck (pg_isready): `--wait` returns once it passes, or fails.
  { name: 'up', command: ['docker', 'compose', 'up', '-d', '--wait', 'db'] },
  { name: 'migrate', command: ['bun', 'run', 'db:migrate'] },
]

const failure = (steps: Step[], index: number, code: number) => {
  const step = steps[index]
  const left = steps.slice(index).map(({ command, hint }) => `  ${command?.join(' ') ?? hint}`)
  return `template init: step ${step?.name} failed (exit ${code}); still to run, from the root:\n${left.join('\n')}`
}

/**
 * `init <scope>`: validates the scope, renames `@tc96/` (once: a second run with the same scope skips it), runs
 * `bun install` and `bun run lint:generate` (the generated `[lint]` region sorts the workspace names), prepares the
 * `.env` files without overwriting one, and starts the database and its migrations unless `--skip-db`. An invalid
 * scope, or a tree whose workspaces are (even partly) in another scope, exits 1 before any write.
 */
export const init = async (args: string[], io: CliIo): Promise<number> => {
  const { root, log, error, run } = io
  const parsed = parseArgs(args, { boolean: ['--skip-db'] })
  if (typeof parsed === 'string' || parsed.positional.length !== 1) {
    error(`template init: ${typeof parsed === 'string' ? parsed : 'one scope expected'}\n${USAGE}`)
    return 1
  }
  const scope = normalizeScope(parsed.positional[0] ?? '')
  const problem = scopeProblem(scope, upstreamScopesOf(root))
  if (problem !== undefined) {
    error(`template init: ${problem}`)
    return 1
  }

  // Step 2, the rename: only while `@tc96/` is there, and never over workspaces already in a third scope.
  const others = workspaceScopesOf(root).filter((found) => found !== TEMPLATE_SCOPE && found !== scope)
  if (others.length > 0) {
    error(`template init: workspaces already in ${others.join(', ')}: this tree was started under another scope`)
    return 1
  }
  const pending = filesToRename(root)
  if (pending.length > 0) {
    log(`rename: ${TEMPLATE_SCOPE}/ → ${scope}/ in ${renameScope(root, scope).length} files`)
  } else if (workspaceScopesOf(root).includes(scope)) {
    log(`rename: already done (the workspaces are ${scope}/*)`)
  } else {
    error(`template init: no ${TEMPLATE_SCOPE}/ to rename and no workspace in ${scope}`)
    return 1
  }

  const steps = stepsOf(scope)
  for (const [index, step] of steps.entries()) {
    if (step.name === 'env') {
      for (const line of prepareEnvFiles(root, io.secret)) log(`env: ${line}`)
      continue
    }
    if (parsed.present.has('--skip-db') && (step.name === 'up' || step.name === 'migrate')) continue
    log(`${step.name}: ${step.command?.join(' ')}`)
    const code = await run(step.command ?? [], root)
    if (code !== 0) {
      error(failure(steps, index, code))
      return 1
    }
  }
  log(
    parsed.present.has('--skip-db')
      ? 'database: skipped (--skip-db); run docker compose up -d --wait db and bun run db:migrate when Docker is up'
      : `template init: ${scope} is ready`,
  )
  return 0
}

// `owner/repo`, GitHub's characters, never `.` or `..` alone.
const SOURCE = /^(?!\.\.?\/)[A-Za-z0-9_.-]+\/(?!\.\.?$)[A-Za-z0-9_.-]+$/

const readVersionFile = (root: string): { source: string; version: string } | string => {
  const path = join(root, VERSION_FILE)
  if (!existsSync(path)) return `${VERSION_FILE}: missing`
  let json: unknown
  try {
    json = JSON.parse(readFileSync(path, 'utf8'))
  } catch {
    return `${VERSION_FILE}: not valid JSON`
  }
  const { source, version } = (json ?? {}) as { source?: unknown; version?: unknown }
  if (typeof source !== 'string' || !SOURCE.test(source) || source.includes('..')) {
    return `${VERSION_FILE}: no source <owner>/<repo>`
  }
  if (!isVersion(version)) return `${VERSION_FILE}: no version <major>.<minor>.<patch>`
  return { source, version }
}

/**
 * `check`, the drift check: the project's version against the newest template changelog, read from `--changelog`,
 * then `TC96_TEMPLATE_CHANGELOG`, then the `CHANGELOG.md` of the source's `main` on GitHub. Exits 0 when up to date,
 * 1 when behind (listing the newer entries), 2 when the arguments, the version file or the changelog cannot be read.
 */
export const check = async (args: string[], { root, log, error, readSource, env }: CliIo): Promise<number> => {
  const parsed = parseArgs(args, { valued: ['--changelog'] })
  if (typeof parsed === 'string' || parsed.positional.length > 0) {
    error(`template check: ${typeof parsed === 'string' ? parsed : 'no argument expected'}\n${USAGE}`)
    return 2
  }
  const file = readVersionFile(root)
  if (typeof file === 'string') {
    error(`template check: ${file}`)
    return 2
  }
  const location =
    parsed.values['--changelog'] ??
    env[CHANGELOG_ENV] ??
    `https://api.github.com/repos/${file.source}/contents/CHANGELOG.md?ref=main`

  let text: string
  try {
    text = await readSource(location)
  } catch (reason) {
    error(`template check: cannot read ${location} (${(reason as Error).message})`)
    return 2
  }
  const entries = parseChangelog(text)
  const latest = latestEntry(entries)
  if (latest === undefined) {
    error(`template check: ${location} has no "## <major>.<minor>.<patch>" entry`)
    return 2
  }

  const newer = entries
    .filter(({ version }) => compareVersions(version, file.version) > 0)
    .sort((a, b) => compareVersions(b.version, a.version))
  if (newer.length === 0) {
    log(`template check: up to date (${file.source} ${file.version}, newest ${latest.version})`)
    return 0
  }
  log(`template check: ${file.version} is behind ${latest.version}; the entries to port, newest first:`)
  for (const { heading, body } of newer) log(`\n## ${heading}\n${body}`)
  return 1
}

/**
 * `env`: copies every `.env.example` in the tree to the `.env` beside it, never over an existing one. The api's
 * `BETTER_AUTH_SECRET` is generated when the example leaves it out, leaves it empty, or holds a public placeholder,
 * and the value is never printed. No argument.
 */
export const copyEnv = (args: string[], { root, log, error, secret }: CliIo): number => {
  const parsed = parseArgs(args, {})
  if (typeof parsed === 'string' || parsed.positional.length > 0) {
    error(`template env: ${typeof parsed === 'string' ? parsed : 'no argument expected'}\n${USAGE}`)
    return 1
  }
  for (const line of copyEnvExamples(root, secret)) log(`env: ${line}`)
  return 0
}

export const main = async (args: string[], io: CliIo): Promise<number> => {
  const [command, ...rest] = args
  if (command === 'init') return init(rest, io)
  if (command === 'env') return copyEnv(rest, io)
  if (command === 'check') return check(rest, io)
  io.error(USAGE)
  return 1
}

/** Commands through `Bun.spawn`; a command that cannot start (ENOENT: not installed) prints why and exits 127. */
export const spawnRun =
  (error: (line: string) => void): Run =>
  async (command, cwd) => {
    try {
      return await Bun.spawn(command, { cwd, stdout: 'inherit', stderr: 'inherit' }).exited
    } catch (reason) {
      error(`${command[0]}: cannot run (${(reason as Error).message})`)
      return 127
    }
  }

/**
 * The headers of a changelog request: the raw media type for the GitHub contents API, and the token only when the
 * location is on GitHub (`api.github.com` or `raw.githubusercontent.com`), so a token never leaves for another host
 * named by `--changelog`. A private template needs the token; a public one works without it.
 */
export const changelogHeaders = (location: string, token: string | undefined): Record<string, string> => {
  const { hostname } = new URL(location)
  const github = hostname === 'api.github.com' || hostname === 'raw.githubusercontent.com'
  return {
    ...(hostname === 'api.github.com' ? { accept: 'application/vnd.github.raw+json' } : {}),
    ...(github && token ? { authorization: `Bearer ${token}` } : {}),
  }
}

/** `GITHUB_TOKEN`, then `GH_TOKEN`, then the token of the `gh` CLI when it is installed and logged in. */
const githubToken = (env: NodeJS.ProcessEnv): string | undefined => {
  const fromEnv = env.GITHUB_TOKEN || env.GH_TOKEN
  if (fromEnv) return fromEnv
  try {
    const result = Bun.spawnSync(['gh', 'auth', 'token'], { stdout: 'pipe', stderr: 'ignore' })
    const token = result.stdout.toString().trim()
    return result.exitCode === 0 && token ? token : undefined
  } catch {
    return undefined
  }
}

/** The real io: commands through `spawnRun`, the changelog from a file or `fetch` (10 s at most). */
export const realIo = (root: string): CliIo => ({
  root,
  log: console.log,
  error: console.error,
  run: spawnRun(console.error),
  readSource: async (location) => {
    if (/^https?:\/\//.test(location)) {
      const headers = changelogHeaders(location, githubToken(process.env))
      const response = await fetch(location, { headers, signal: AbortSignal.timeout(10_000) })
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      return response.text()
    }
    return readFileSync(isAbsolute(location) ? location : join(root, location), 'utf8')
  },
  env: process.env,
  secret: randomSecret,
})

if (import.meta.main) process.exit(await main(Bun.argv.slice(2), realIo(resolve(import.meta.dir, '../../../..'))))
