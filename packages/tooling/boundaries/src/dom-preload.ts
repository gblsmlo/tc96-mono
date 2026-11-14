import { importsOf, manifestOf, manifestProblems, packageOf, type Workspace } from '@tc96/package-checks'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

/**
 * The DOM stays with the packages that render (CORE-03, item 5; wave 2 review of CORE-04): `bun test` reads the
 * `bunfig.toml` of the directory it runs from, so the root `bunfig.toml` preloads nothing, and a workspace that declares platforms,
 * whose entries are all `isomorphic` or `server` has no `[test] preload` that registers a DOM. A preload registers a
 * DOM when it names a DOM module (`happy-dom`, `@happy-dom/global-registrator`, `jsdom`, `global-jsdom`, the
 * `@tc96/test-kit/happy-dom` preload) or is a file of the package that imports one.
 */

const DOM_PACKAGES = ['happy-dom', '@happy-dom/global-registrator', 'jsdom', 'global-jsdom']
const DOM_PRELOADS = ['@tc96/test-kit/happy-dom']

const isDomModule = (specifier: string) =>
  DOM_PRELOADS.includes(specifier) || DOM_PACKAGES.includes(packageOf(specifier))

/** The `[test] preload` entries of a `bunfig.toml` text (a string or a list). */
export const preloadsOf = (bunfig: string): string[] => {
  const preload = (Bun.TOML.parse(bunfig) as { test?: { preload?: unknown } }).test?.preload
  if (typeof preload === 'string') return [preload]
  return Array.isArray(preload) ? preload.filter((item): item is string => typeof item === 'string') : []
}

const registersDom = (bunfigPath: string, preload: string) => {
  if (isDomModule(preload)) return true
  if (!preload.startsWith('.')) return false
  const file = join(dirname(bunfigPath), preload)
  return existsSync(file) && importsOf(readFileSync(file, 'utf8')).some(({ specifier }) => isDomModule(specifier))
}

export const domPreloadViolations = (root: string, workspaces: Workspace[]): string[] => {
  const violations: string[] = []
  const rootBunfig = join(root, 'bunfig.toml')
  if (existsSync(rootBunfig)) {
    for (const preload of preloadsOf(readFileSync(rootBunfig, 'utf8'))) {
      violations.push(
        `bunfig.toml: [test] preload ${preload} (the root preloads nothing: the DOM stays with the packages that render)`,
      )
    }
  }
  for (const workspace of workspaces) {
    if (manifestProblems(workspace).length > 0) continue
    const platforms = Object.values(manifestOf(workspace).platform ?? {})
    if (platforms.length === 0 || platforms.includes('browser')) continue
    const bunfig = join(root, workspace.dir, 'bunfig.toml')
    if (!existsSync(bunfig)) continue
    for (const preload of preloadsOf(readFileSync(bunfig, 'utf8'))) {
      if (registersDom(bunfig, preload)) {
        violations.push(
          `${workspace.dir}/bunfig.toml: [test] preload ${preload} registers a DOM (${workspace.name} has no browser entry: its tests run without a DOM)`,
        )
      }
    }
  }
  return violations
}
