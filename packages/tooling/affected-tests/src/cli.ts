import { resolve } from 'node:path'
import { readWorkspaces, selectWorkspaces, testCommand, type Workspace } from './select'

/**
 * The entry of `@tc96/affected-tests`, run by its file path from the repository root (`bun run test:affected`):
 *   bun packages/tooling/affected-tests/src/cli.ts [--base <ref>] [--dry-run]
 * It tests only the workspaces a change touches, their dependents, and the workspaces whose tests read the change. The change is `git diff <base>...HEAD` plus the
 * staged, unstaged and untracked files. It is a fast check for the edit loop and the pull request; the gate is still
 * `bun run check`, which runs every test.
 */

export const USAGE = 'Usage: bun packages/tooling/affected-tests/src/cli.ts [--base <ref>] [--dry-run]'
export const DEFAULT_BASE = 'main'

/** Runs a command in `cwd`, its output passed through, and resolves to its exit code. */
export type Run = (command: string[], cwd: string) => Promise<number>

/** The files a change touches against `base`, or the reason git could not list them. */
export type ChangedFiles = (base: string, cwd: string) => Promise<string[] | { error: string }>

export type CliIo = {
  root: string
  log: (line: string) => void
  error: (line: string) => void
  run: Run
  changedFiles: ChangedFiles
  workspaces: (root: string) => Promise<Workspace[]>
}

const parseArgs = (args: string[]): { base: string; dryRun: boolean } | string => {
  let base = DEFAULT_BASE
  let dryRun = false
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]
    if (arg === '--dry-run') dryRun = true
    else if (arg === '--base') {
      const value = args[++i]
      if (value === undefined || value.startsWith('--')) return '--base needs a value'
      base = value
    } else return `unknown argument: ${arg}`
  }
  return { base, dryRun }
}

/** Exit codes: the test command's own; 0 when nothing changed; 1 for bad arguments; 2 when git cannot list the change. */
export const main = async (args: string[], io: CliIo): Promise<number> => {
  const parsed = parseArgs(args)
  if (typeof parsed === 'string') {
    io.error(parsed)
    io.error(USAGE)
    return 1
  }
  const files = await io.changedFiles(parsed.base, io.root)
  if (!Array.isArray(files)) {
    io.error(`cannot list the change against ${parsed.base}: ${files.error}`)
    return 2
  }
  const selection = selectWorkspaces(files, await io.workspaces(io.root))
  io.log(
    `base ${parsed.base}: ${files.length} changed file(s), ${selection.all ? 'a file outside every workspace, so all of them' : `touched ${selection.withDependents.join(', ') || 'none'}; readers ${selection.alone.join(', ') || 'none'}`}`,
  )
  const command = testCommand(selection)
  if (!command) {
    io.log('nothing to test')
    return 0
  }
  io.log(command.join(' '))
  return parsed.dryRun ? 0 : io.run(command, io.root)
}

const lines = (text: string) => text.split('\n').filter(Boolean)

/** `git diff <base>...HEAD`, then the working tree against `HEAD`, then the untracked files git does not ignore. */
export const gitChangedFiles: ChangedFiles = async (base, cwd) => {
  const commands = [
    ['git', 'diff', '--name-only', `${base}...HEAD`],
    ['git', 'diff', '--name-only', 'HEAD'],
    ['git', 'ls-files', '--others', '--exclude-standard'],
  ]
  const files = new Set<string>()
  for (const command of commands) {
    const proc = Bun.spawnSync(command, { cwd, stdout: 'pipe', stderr: 'pipe' })
    if (proc.exitCode !== 0) return { error: proc.stderr.toString().trim() || `${command.join(' ')} failed` }
    for (const file of lines(proc.stdout.toString())) files.add(file)
  }
  return [...files].sort()
}

const spawnRun: Run = async (command, cwd) => Bun.spawn(command, { cwd, stdout: 'inherit', stderr: 'inherit' }).exited

if (import.meta.main)
  process.exit(
    await main(Bun.argv.slice(2), {
      root: resolve(import.meta.dir, '../../../..'),
      log: console.log,
      error: console.error,
      run: spawnRun,
      changedFiles: gitChangedFiles,
      workspaces: readWorkspaces,
    }),
  )
