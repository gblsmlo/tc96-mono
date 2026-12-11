import { Glob } from 'bun'
import { join } from 'node:path'

/** A workspace of the repository: its folder relative to the root, and its npm name. */
export type Workspace = { dir: string; name: string }

/**
 * What a change asks to test. `all` when a changed file sits outside every workspace and no rule below maps it (a root
 * config, the lockfile): nothing ties that file to one workspace, so every workspace runs. Otherwise `withDependents`
 * lists the workspaces the change touches, tested with every workspace that depends on them, and `alone` the
 * workspaces whose tests read the change without depending on it, tested without their dependents.
 */
export type Selection = { all: true } | { all: false; withDependents: string[]; alone: string[] }

/** Root paths only people read: no test opens them, so a change to them alone tests nothing. A folder ends in `/`. */
export const DOCUMENTS = ['README.md', 'AGENTS.md', 'docs/']

/** Root files that a workspace's tests read from the repository root, and the workspaces that read them. */
export const ROOT_READERS: Record<string, string[]> = {
  'CHANGELOG.md': ['@tc96/template'],
  '.tc96-template.json': ['@tc96/template'],
}

/**
 * The workspaces whose tests read the files of every other workspace, with no dependency on them:
 * the manifest checks, the single source of the roles, the scan for a verified-email bypass, and this runner's own
 * reading of the manifests. A change in any workspace can break them, so they run, without their dependents, whenever a
 * workspace changes. A test
 * that reaches the repository root belongs to one of these or to `ROOT_READERS`, which `test/select.test.ts` checks.
 */
export const REPOSITORY_WIDE = ['@tc96/affected-tests', '@tc96/api', '@tc96/auth-schemas', '@tc96/package-checks']

/** The workspaces the root `package.json` lists, read from each folder's own `package.json`. */
export const readWorkspaces = async (root: string): Promise<Workspace[]> => {
  const manifest = await Bun.file(join(root, 'package.json')).json()
  const workspaces: Workspace[] = []
  for (const pattern of manifest.workspaces as string[])
    for await (const path of new Glob(`${pattern}/package.json`).scan({ cwd: root, onlyFiles: true })) {
      const { name } = await Bun.file(join(root, path)).json()
      workspaces.push({ dir: path.slice(0, -'/package.json'.length), name })
    }
  return workspaces.sort((a, b) => a.dir.localeCompare(b.dir))
}

/** The workspace that owns a file: the one with the longest folder that contains it, or none. */
export const ownerOf = (file: string, workspaces: Workspace[]): Workspace | undefined =>
  workspaces.filter(({ dir }) => file.startsWith(`${dir}/`)).sort((a, b) => b.dir.length - a.dir.length)[0]

const isDocument = (file: string) =>
  DOCUMENTS.some((path) => (path.endsWith('/') ? file.startsWith(path) : file === path))

export const selectWorkspaces = (files: string[], workspaces: Workspace[]): Selection => {
  const withDependents = new Set<string>()
  const alone = new Set<string>()
  for (const file of files) {
    const owner = ownerOf(file, workspaces)
    if (owner) withDependents.add(owner.name)
    else if (ROOT_READERS[file]) for (const name of ROOT_READERS[file]) alone.add(name)
    else if (!isDocument(file)) return { all: true }
  }
  if (withDependents.size > 0) for (const name of REPOSITORY_WIDE) alone.add(name)
  return {
    all: false,
    withDependents: [...withDependents].sort(),
    alone: [...alone].filter((name) => !withDependents.has(name)).sort(),
  }
}

/**
 * The `bun run` command that runs `script` (`test` by default; the CI also uses it for `typecheck`) over a selection,
 * or `null` when nothing is to run. It runs the script of each
 * touched workspace with its dependents, and of each reader alone, in parallel, and keeps going after a failure: without `--no-exit-on-error` the
 * first failing workspace cancels the others and hides their failures. It never passes `--changed` to `bun test`,
 * whose import graph does not follow an import of another workspace by its name, so a dependent's failure would pass.
 */
export const testCommand = (selection: Selection, script = 'test'): string[] | null => {
  const filters = selection.all
    ? ['--filter', '*']
    : [
        ...selection.withDependents.flatMap((name) => ['--filter', `...${name}`]),
        ...selection.alone.flatMap((name) => ['--filter', name]),
      ]
  if (filters.length === 0) return null
  return ['bun', 'run', '--parallel', '--no-exit-on-error', ...filters, script]
}
