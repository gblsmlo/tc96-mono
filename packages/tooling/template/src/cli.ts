import { existsSync, readFileSync } from 'node:fs'
import { isAbsolute, join, resolve } from 'node:path'
import { compareVersions, isVersion, parseChangelog } from './changelog'
import { prepareEnvFiles, randomSecret } from './env-files'
import { filesToRename, normalizeScope, packageNamesOf, renameScope, scopeProblem, TEMPLATE_SCOPE } from './rename'

/**
 * The entry of `@tc96/template` (item 9 of TPL-01), run by its file path from the repository root:
 *   bun packages/tooling/template/src/cli.ts init <scope> [--skip-db]   start a project from the template
 *   bun packages/tooling/template/src/cli.ts check [--changelog <path or url>]   the drift check
 * The commands it runs (`bun install`, docker, the migrations) go through `run`, the changelog through `readSource`,
 * so a test drives both without a network, a container or an install.
 */

export const USAGE = [
  'Usage: bun packages/tooling/template/src/cli.ts init <scope> [--skip-db]',
  '       bun packages/tooling/template/src/cli.ts check [--changelog <path or url>]',
].join('\n')

/** The version file of a project (item 9 of TPL-01): the template it was born from, and that template's version. */
export const VERSION_FILE = '.tc96-template.json'
export const CHANGELOG_ENV = 'TC96_TEMPLATE_CHANGELOG'

/** Runs a command in `cwd`, its output passed through, and resolves to its exit code. */
export type Run = (command: string[], cwd: string) => Promise<number>

export type CliIo = {
  root: string
  log: (line: string) => void
  error: (line: string) => void
  run: Run
  /** Reads the template's changelog from a path (relative to `root`) or an `http(s)` URL. */
  readSource: (location: string) => Promise<string>
  env: Record<string, string | undefined>
  sleep: (ms: number) => Promise<void>
  secret: () => string
}

const flagValue = (args: string[], flag: string) => {
  const index = args.indexOf(flag)
  return index === -1 ? undefined : args[index + 1]
}

const DB_COMMANDS = ['docker compose up -d db', 'bun run db:migrate']

/** Steps 5 and 6: the database up and accepting connections, then the migrations. `false` when one fails. */
const startDatabase = async ({ root, log, run, sleep }: CliIo, attempts = 30): Promise<boolean> => {
  log('database: docker compose up -d db')
  if ((await run(['docker', 'compose', 'up', '-d', 'db'], root)) !== 0) return false
  // The database name and its user are not renamed (item 9 of TPL-01): `tc96` and `postgres`, as in docker-compose.yml.
  const ready = ['docker', 'compose', 'exec', '-T', 'db', 'pg_isready', '-U', 'postgres', '-d', 'tc96']
  let accepting = false
  for (let attempt = 0; attempt < attempts && !accepting; attempt++) {
    accepting = (await run(ready, root)) === 0
    if (!accepting) await sleep(1000)
  }
  if (!accepting) return false
  log('database: accepting connections; bun run db:migrate')
  return (await run(['bun', 'run', 'db:migrate'], root)) === 0
}

/**
 * `init <scope>`: validates the scope, renames `@tc96/` (once: a second run with the same scope skips it), runs
 * `bun install` and `bun run lint:generate`, prepares the `.env` files without overwriting one, and starts the database and its migrations
 * unless `--skip-db`. An invalid scope, or a project already started under another scope, exits 1 before any write.
 */
export const init = async (args: string[], io: CliIo): Promise<number> => {
  const { root, log, error, run } = io
  const input = args.find((arg) => !arg.startsWith('--'))
  if (input === undefined) {
    error(USAGE)
    return 1
  }
  const scope = normalizeScope(input)
  const problem = scopeProblem(scope)
  if (problem !== undefined) {
    error(`template init: ${problem}`)
    return 1
  }

  // Step 2, the rename, only while the template's scope is still there.
  if (filesToRename(root).length > 0) {
    const files = renameScope(root, scope)
    log(`rename: ${TEMPLATE_SCOPE}/ → ${scope}/ in ${files.length} files`)
  } else if (packageNamesOf(root).some((name) => name.startsWith(`${scope}/`))) {
    log(`rename: already done (the workspaces are ${scope}/*)`)
  } else {
    error(
      `template init: no ${TEMPLATE_SCOPE}/ left and no workspace named ${scope}/*: the project was started under another scope`,
    )
    return 1
  }

  log('install: bun install')
  if ((await run(['bun', 'install'], root)) !== 0) {
    error('template init: bun install failed; run it again, then the remaining steps')
    return 1
  }

  // The [lint] region of bunfig.toml is generated from the workspace names, sorted: the new scope can sort before a
  // third-party name the old one sorted after, so it is regenerated, not just renamed.
  log('lint: bun run lint:generate')
  if ((await run(['bun', 'run', 'lint:generate'], root)) !== 0) {
    error('template init: bun run lint:generate failed; run it again, then the remaining steps')
    return 1
  }

  for (const line of prepareEnvFiles(root, io.secret)) log(`env: ${line}`)

  if (args.includes('--skip-db')) {
    log(`database: skipped (--skip-db); run ${DB_COMMANDS.join(' and ')} when Docker is up`)
    return 0
  }
  if (!(await startDatabase(io))) {
    error(`template init: the database is not up; run, from the root:\n  ${DB_COMMANDS.join('\n  ')}`)
    return 1
  }
  log(`template init: ${scope} is ready`)
  return 0
}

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
  if (typeof source !== 'string' || !/^[\w.-]+\/[\w.-]+$/.test(source))
    return `${VERSION_FILE}: no source <owner>/<repo>`
  if (!isVersion(version)) return `${VERSION_FILE}: no version <major>.<minor>.<patch>`
  return { source, version }
}

/**
 * `check`, the drift check: the project's version against the newest template changelog, read from `--changelog`,
 * then `TC96_TEMPLATE_CHANGELOG`, then the `CHANGELOG.md` of the source's `main` on GitHub. Exits 0 when up to date,
 * 1 when behind (listing the newer entries), 2 when the version file or the changelog cannot be read.
 */
export const check = async (args: string[], { root, log, error, readSource, env }: CliIo): Promise<number> => {
  const file = readVersionFile(root)
  if (typeof file === 'string') {
    error(`template check: ${file}`)
    return 2
  }
  const location =
    flagValue(args, '--changelog') ??
    env[CHANGELOG_ENV] ??
    `https://raw.githubusercontent.com/${file.source}/main/CHANGELOG.md`

  let text: string
  try {
    text = await readSource(location)
  } catch (reason) {
    error(`template check: cannot read ${location} (${(reason as Error).message})`)
    return 2
  }
  const entries = parseChangelog(text)
  const latest = entries[0]
  if (latest === undefined) {
    error(`template check: ${location} has no "## <version>" entry`)
    return 2
  }

  const newer = entries.filter(({ version }) => compareVersions(version, file.version) > 0)
  if (newer.length === 0) {
    log(`template check: up to date (${file.source} ${file.version}, newest ${latest.version})`)
    return 0
  }
  log(`template check: ${file.version} is behind ${latest.version}; the entries to port, newest first:`)
  for (const { heading, body } of newer) log(`\n## ${heading}\n${body}`)
  return 1
}

export const main = async (args: string[], io: CliIo): Promise<number> => {
  const [command, ...rest] = args
  if (command === 'init') return init(rest, io)
  if (command === 'check') return check(rest, io)
  io.error(USAGE)
  return 1
}

/** The real io: commands through `Bun.spawn`, the changelog from a file or `fetch`. */
export const realIo = (root: string): CliIo => ({
  root,
  log: console.log,
  error: console.error,
  run: (command, cwd) => Bun.spawn(command, { cwd, stdout: 'inherit', stderr: 'inherit' }).exited,
  readSource: async (location) => {
    if (/^https?:\/\//.test(location)) {
      const response = await fetch(location)
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      return response.text()
    }
    return readFileSync(isAbsolute(location) ? location : join(root, location), 'utf8')
  },
  env: process.env,
  sleep: (ms) => Bun.sleep(ms),
  secret: randomSecret,
})

if (import.meta.main) process.exit(await main(Bun.argv.slice(2), realIo(resolve(import.meta.dir, '../../../..'))))
