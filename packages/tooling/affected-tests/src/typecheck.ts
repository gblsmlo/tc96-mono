#!/usr/bin/env bun
import {
  type CliIo,
  CONFIG_PATH,
  DEFAULT_BASE,
  gitChangedFiles,
  parseConfig,
  readConfigFile,
  readWorkspaces,
  repositoryRoot,
  type Selection,
  selectionRules,
  selectWorkspaces,
  spawnRun,
} from '@tc96/ci-kit'

/**
 * The `typecheck` job of CI and of `bun run ci:local`: checks the types of what a change can break, chosen by the same
 * rules as its unit tests (`.github/ci/plan.json`). `@tc96/ci-kit` plans a typecheck job but has no command to run one.
 *   bun packages/tooling/affected-tests/src/typecheck.ts [--scope all|affected|none] [--base <ref>]
 * `all` checks every workspace; `affected`, the default and what `ci:local` runs, checks the changed workspaces with
 * their dependents and the workspaces that read the change; `none` checks nothing.
 */
export const TYPECHECK_USAGE =
  'Usage: bun packages/tooling/affected-tests/src/typecheck.ts [--scope all|affected|none] [--base <ref>]'

const SCOPES = ['all', 'affected', 'none'] as const

type Scope = (typeof SCOPES)[number]

const parseArgs = (args: string[]): { scope: Scope; base: string } | string => {
  let scope: Scope = 'affected'
  let base = DEFAULT_BASE
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]
    const value = args[i + 1]
    if (arg !== '--scope' && arg !== '--base') return `unknown argument: ${arg}`
    if (value === undefined || value.startsWith('--')) return `${arg} needs a value`
    i++
    if (arg === '--base') base = value
    else if ((SCOPES as readonly string[]).includes(value)) scope = value as Scope
    else return 'typecheck needs --scope all, affected or none'
  }
  return { scope, base }
}

/**
 * The `bun run` command that checks the types of a selection, or `null` when it selects no workspace. It checks every
 * touched workspace with its dependents and each reader alone, in parallel, and keeps going after a failure so every
 * broken workspace shows.
 */
export const typecheckCommand = (selection: Selection): string[] | null => {
  if (selection.all) return ['bun', 'run', 'typecheck']
  const filters = [
    ...selection.withDependents.flatMap((name) => ['--filter', `...${name}`]),
    ...selection.alone.flatMap((name) => ['--filter', name]),
  ]
  return filters.length === 0 ? null : ['bun', 'run', '--parallel', '--no-exit-on-error', ...filters, 'typecheck']
}

/** Exit codes: the typecheck's own; 1 for bad arguments or a bad config; 2 when git cannot list the change. */
export const typecheckMain = async (args: string[], io: CliIo): Promise<number> => {
  const parsed = parseArgs(args)
  if (typeof parsed === 'string') {
    io.error(parsed)
    io.error(TYPECHECK_USAGE)
    return 1
  }
  if (parsed.scope === 'none') {
    io.log('no typecheck for this change')
    return 0
  }
  if (parsed.scope === 'all') return io.run(['bun', 'run', 'typecheck'], io.root)
  const raw = await io.readConfig(io.root, CONFIG_PATH)
  const config = raw === undefined ? 'the file does not exist' : parseConfig(raw)
  if (typeof config === 'string') {
    io.error(`${CONFIG_PATH}: ${config}`)
    return 1
  }
  const files = await io.changedFiles(parsed.base, io.root)
  if (!Array.isArray(files)) {
    io.error(`cannot list the change against ${parsed.base}: ${files.error}`)
    return 2
  }
  const command = typecheckCommand(selectWorkspaces(files, await io.workspaces(io.root), selectionRules(config)))
  if (!command) {
    io.log('no workspace to typecheck')
    return 0
  }
  io.log(command.join(' '))
  return io.run(command, io.root)
}

if (import.meta.main)
  process.exit(
    await typecheckMain(Bun.argv.slice(2), {
      root: repositoryRoot(),
      log: console.log,
      error: console.error,
      run: spawnRun,
      changedFiles: gitChangedFiles,
      workspaces: readWorkspaces,
      readConfig: readConfigFile,
    }),
  )
