/** The changed files of a delivery, split by where they are checked. */
export type ChangedScope = {
  /** Files inside a workspace: they choose the tests and type checks this machine runs. */
  local: string[]
  /** Files no workspace owns (the lockfile, a root config, a scenario), without the documents. */
  leftToCi: string[]
}

const NAMED_FILES = 5
const DOCUMENT_NAMES = ['README.md', 'AGENTS.md']

const isDocument = (path: string) =>
  path.startsWith('docs/') || DOCUMENT_NAMES.includes(path.slice(path.lastIndexOf('/') + 1))

/**
 * Splits changed paths by the `workspaces` patterns of the root `package.json`. It matches the path, not the disk, so a
 * file of a workspace that was just deleted still counts as local.
 */
export const splitChangedFiles = (files: string[], workspacePatterns: string[]): ChangedScope => {
  const workspaces = workspacePatterns.map((pattern) => new Bun.Glob(`${pattern}/**/*`))
  const isLocal = (path: string) => workspaces.some((workspace) => workspace.match(path))
  const paths = [...new Set(files)].sort()
  return {
    local: paths.filter(isLocal),
    leftToCi: paths.filter((path) => !isLocal(path) && !isDocument(path)),
  }
}

/** The paths in the output of a git command run with `-z`. */
export const pathsOf = (output: string): string[] => output.split('\0').filter(Boolean)

/** What moon reads from stdin as the changed files. */
export const moonInput = (files: string[]): string =>
  // moon ignores a plain list of paths without a warning, and then runs every task.
  JSON.stringify({ files })

/** One line naming the files only CI checks, or none when there is no such file. */
export const leftToCiLine = (files: string[]): string | undefined => {
  if (files.length === 0) return undefined
  const hidden = files.length - NAMED_FILES
  return `Left to CI, outside every workspace: ${files.slice(0, NAMED_FILES).join(', ')}${hidden > 0 ? ` and ${hidden} more` : ''}`
}
