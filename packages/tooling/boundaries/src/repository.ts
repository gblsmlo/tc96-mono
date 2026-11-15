import { Glob } from 'bun'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { readWorkspaces, type Workspace } from '@tc96/package-checks'

/**
 * What the boundary rules read: the workspaces and the text of every `src/**` and `test/**` file of each one. A test
 * builds a `Repository` by hand (a fixture); `readRepository` reads the real one from disk.
 */
export type Repository = {
  /** The absolute repository root: an absolute specifier is resolved against it. */
  root: string
  workspaces: Workspace[]
  /** Source text by path relative to the root, with `/` separators. */
  files: Record<string, string>
}

// The build and framework outputs (the `.astro` folder among them), and the generated route tree of the admin. An
// `.astro` file is read whole; the rules read only its frontmatter.
const SKIPPED = new Set(['dist', 'node_modules', '.test-output', 'drizzle', '.astro', '.output', '.tanstack'])
const GENERATED = new Set(['routeTree.gen.ts'])
const SOURCE = '{src,test}/**/*.{ts,tsx,mts,cts,js,mjs,astro}'

/** The `src/**` and `test/**` files of a workspace, skipping the outputs, `drizzle` and the generated route tree. */
export const sourceFilesOf = (root: string, workspace: Workspace) =>
  [...new Glob(SOURCE).scanSync({ cwd: join(root, workspace.dir) })]
    .filter((file) => !file.split('/').some((segment) => SKIPPED.has(segment) || GENERATED.has(segment)))
    .map((file) => `${workspace.dir}/${file}`)
    .sort()

export const readRepository = (root: string): Repository => {
  const workspaces = readWorkspaces(root)
  const files: Record<string, string> = {}
  for (const workspace of workspaces) {
    for (const file of sourceFilesOf(root, workspace)) files[file] = readFileSync(join(root, file), 'utf8')
  }
  return { root, workspaces, files }
}
