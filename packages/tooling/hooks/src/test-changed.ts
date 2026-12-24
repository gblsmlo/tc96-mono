import { join, resolve } from 'node:path'
import { leftToCiLine, moonInput, pathsOf, splitChangedFiles } from './changed-scope'

/**
 * Tests and type checks the workspaces a delivery changed and the ones that declare them directly, for whoever is about
 * to deliver: a person, a git hook or an agent. The delivery is everything since the merge base with the default branch,
 * uncommitted and untracked files included. It refuses to pass when that merge base cannot be found.
 */

const ROOT = resolve(import.meta.dir, '../../../..')
const DEFAULT_BRANCH = 'origin/main'

const git = (...args: string[]) => {
  const { exitCode, stdout, stderr } = Bun.spawnSync(['git', ...args], { cwd: ROOT, stdout: 'pipe', stderr: 'pipe' })
  return { ok: exitCode === 0, output: stdout.toString(), error: stderr.toString().trim() }
}

const fail = (message: string, detail: string): never => {
  console.error([`test:changed: ${message}`, detail].filter(Boolean).join('\n'))
  process.exit(1)
}

const changedFiles = (): string[] => {
  const base = git('merge-base', DEFAULT_BRANCH, 'HEAD')
  if (!base.ok) {
    fail(`no merge base with ${DEFAULT_BRANCH}, so the scope is unknown. Fetch it with its history.`, base.error)
  }
  // Without rename detection a moved file is listed under both names, so the workspace it left is checked too.
  const tracked = git('diff', '--name-only', '--no-renames', '-z', base.output.trim())
  const untracked = git('ls-files', '--others', '--exclude-standard', '-z')
  for (const listed of [tracked, untracked]) if (!listed.ok) fail('git cannot list the changed files.', listed.error)
  return [...pathsOf(tracked.output), ...pathsOf(untracked.output)]
}

const { workspaces } = (await Bun.file(join(ROOT, 'package.json')).json()) as { workspaces: string[] }
const { local, leftToCi } = splitChangedFiles(changedFiles(), workspaces)

const notice = leftToCiLine(leftToCi)
if (notice) console.log(notice)

if (local.length === 0) {
  console.log('No workspace changed: nothing to run.')
  process.exit(0)
}

console.log(`Files changed in workspaces: ${local.length}. Checking those workspaces and the ones that declare them.`)

// The depth counts hops between tasks, and the internal `sources` task sits between the tests of two workspaces:
// `direct` stops at it and selects no dependent.
const scope = ['--affected', '--stdin', '--affected-depth', '2']
const report = ['--quiet', '--summary', 'minimal', '--output-style', 'buffer-only-failure']
const moon = Bun.spawn(['moon', 'run', ':test', ':typecheck', ...scope, ...report], {
  cwd: ROOT,
  stdin: new Blob([moonInput(local)]),
  stdout: 'inherit',
  stderr: 'inherit',
})
process.exit(await moon.exited)
