import { Glob } from 'bun'
import { type Dirent, existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

/**
 * The `tc96` manifest of a workspace `package.json` (`.specs/TEMPLATE.md` section 5, item 4 of TPL-01): the family,
 * the kind and the platform of each `exports` entry. It is the one source of the boundary rules, so nothing here lists
 * a package by hand. The one reader of the repository: `checkEntries` reads the manifests through it, and so will the
 * boundaries runner.
 */

/** The nine kinds of the template (the `core` of ADR-0006 is `contract` here, `ui` is decision 2 of TPL-01). */
export const KINDS = ['app', 'domain', 'infra', 'contract', 'sdk', 'client', 'ui', 'runner', 'kit'] as const
export type Tc96Kind = (typeof KINDS)[number]

export const PLATFORMS = ['isomorphic', 'browser', 'server'] as const
export type Tc96Platform = (typeof PLATFORMS)[number]

/** The kinds whose every `exports` entry declares its platform, no more, no less. */
export const PLATFORM_KINDS: readonly Tc96Kind[] = ['contract', 'sdk', 'client']

export type Tc96Manifest = {
  family: string | null
  kind: Tc96Kind
  /** One platform per `exports` entry (`'.'`, `'./server'`, `'./validators'`). */
  platform?: Record<string, Tc96Platform>
  /** npm names the workspace never imports, their subpaths included. */
  forbidden?: string[]
}

const MANIFEST_FIELDS = ['family', 'kind', 'platform', 'forbidden']

export type Dependencies = Record<string, string>

export type Workspace = {
  /** The workspace directory, relative to the repository root, with `/` separators. */
  dir: string
  /** `<dir>/package.json`: the location every manifest problem names. */
  manifestPath: string
  name: string
  version: string
  /** The keys of `exports` (`'.'` for a string or a conditions object). */
  exports: string[]
  /** The value of each `exports` entry when it is a path (`'./src/index.ts'`), by its key. */
  exportPaths: Record<string, string>
  dependencies: Dependencies
  peerDependencies: Dependencies
  devDependencies: Dependencies
  optionalDependencies: Dependencies
  /** The `tc96` field as written; `manifestProblems` says whether it is a valid `Tc96Manifest`. */
  tc96: unknown
}

type Json = Record<string, unknown>

const isObject = (value: unknown): value is Json => typeof value === 'object' && value !== null && !Array.isArray(value)

const dependenciesOf = (value: unknown): Dependencies =>
  isObject(value)
    ? Object.fromEntries(
        Object.entries(value).filter((entry): entry is [string, string] => typeof entry[1] === 'string'),
      )
    : {}

const isSubpathMap = (value: Json) => {
  const keys = Object.keys(value)
  return keys.length > 0 && keys.every((key) => key.startsWith('.'))
}

const exportKeysOf = (value: unknown): string[] => {
  if (typeof value === 'string') return ['.']
  if (!isObject(value)) return []
  return isSubpathMap(value) ? Object.keys(value) : ['.']
}

// The path an entry points at: the string itself, or the `default` (then `import`) condition of an object.
const pathOf = (target: unknown): string | undefined => {
  if (typeof target === 'string') return target
  if (!isObject(target)) return undefined
  const condition = target.default ?? target.import
  return typeof condition === 'string' ? condition : undefined
}

const exportPathsOf = (value: unknown): Record<string, string> => {
  if (value === undefined) return {}
  const map: Json = isObject(value) && isSubpathMap(value) ? value : { '.': value }
  return Object.fromEntries(
    Object.entries(map).flatMap(([entry, target]) => {
      const path = pathOf(target)
      return path === undefined ? [] : [[entry, path]]
    }),
  )
}

/** A workspace from its directory and its parsed `package.json`. */
export const parseWorkspace = (dir: string, json: Json): Workspace => ({
  dir,
  manifestPath: `${dir}/package.json`,
  name: typeof json.name === 'string' ? json.name : '',
  version: typeof json.version === 'string' ? json.version : '',
  exports: exportKeysOf(json.exports),
  exportPaths: exportPathsOf(json.exports),
  dependencies: dependenciesOf(json.dependencies),
  peerDependencies: dependenciesOf(json.peerDependencies),
  devDependencies: dependenciesOf(json.devDependencies),
  optionalDependencies: dependenciesOf(json.optionalDependencies),
  tc96: json.tc96,
})

/** The workspace patterns of the root `package.json` (an array, or `{ packages }`). */
export const workspacePatternsOf = (root: Json): string[] => {
  const field = Array.isArray(root.workspaces)
    ? root.workspaces
    : isObject(root.workspaces)
      ? root.workspaces.packages
      : []
  return Array.isArray(field) ? field.filter((pattern): pattern is string => typeof pattern === 'string') : []
}

/** The repository root above `dir`: the nearest directory whose `package.json` lists `workspaces`. */
export const repositoryRootOf = (dir: string): string => {
  for (let current = dir; ; current = dirname(current)) {
    const path = join(current, 'package.json')
    if (existsSync(path) && workspacePatternsOf(JSON.parse(readFileSync(path, 'utf8')) as Json).length > 0)
      return current
    if (dirname(current) === current)
      throw new Error(`No repository root (a package.json with workspaces) above ${dir}`)
  }
}

/** Every workspace the root `package.json` lists, sorted by directory. The root itself is not a workspace. */
export const readWorkspaces = (root: string): Workspace[] => {
  const rootManifest = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as Json
  const dirs = new Set<string>()
  for (const pattern of workspacePatternsOf(rootManifest)) {
    const clean = pattern.replace(/\/+$/, '')
    if (!/[*?[{]/.test(clean)) {
      if (existsSync(join(root, clean, 'package.json'))) dirs.add(clean)
      continue
    }
    for (const file of new Glob(`${clean}/package.json`).scanSync({ cwd: root })) {
      if (!file.split('/').includes('node_modules')) dirs.add(file.slice(0, -'/package.json'.length))
    }
  }
  return [...dirs]
    .sort()
    .map((dir) => parseWorkspace(dir, JSON.parse(readFileSync(join(root, dir, 'package.json'), 'utf8')) as Json))
}

const UNSCANNED = new Set(['node_modules', 'dist', '.test-output'])

/**
 * B1: every `packages/**` and `apps/*` package is a workspace of the root list, so none escapes the rules (a
 * `packages/tooling/x` left out of `workspaces` would never be read). `node_modules`, `dist` and `.test-output` are skipped.
 */
export const unlistedPackages = (root: string, workspaces: Workspace[]): string[] => {
  const listed = new Set(workspaces.map(({ manifestPath }) => manifestPath))
  return [...packageManifestsUnder(root, 'packages'), ...packageManifestsUnder(root, 'apps', 1)]
    .filter((file) => !listed.has(file))
    .sort()
    .map((file) => `${file}: not in the workspaces of the root package.json (B1: no package escapes the rules)`)
}

/**
 * The `package.json` files under `dir` (relative to `root`), walking at most `depth` levels and never entering a
 * `node_modules`, `dist` or `.test-output` folder. A folder that disappears during the walk (another suite's temporary
 * output, removed while this one runs in parallel) is skipped, not an error.
 */
const packageManifestsUnder = (root: string, dir: string, depth = Number.POSITIVE_INFINITY): string[] => {
  let entries: Dirent[]
  try {
    entries = readdirSync(join(root, dir), { withFileTypes: true })
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return []
    throw error
  }
  return entries.flatMap((entry) => {
    const path = `${dir}/${entry.name}`
    if (entry.isFile()) return entry.name === 'package.json' ? [path] : []
    if (!entry.isDirectory() || UNSCANNED.has(entry.name) || depth <= 0) return []
    return packageManifestsUnder(root, path, depth - 1)
  })
}

const list = (values: readonly string[]) => values.join(', ')

/**
 * B1 (item 4 of TPL-01): every workspace declares `tc96` with an explicit `family` and one of the nine kinds; a
 * `contract`, `sdk` or `client` has `exports` and one known platform per entry, no more, no less; no workspace
 * declares a platform for an entry it does not export. Each problem reads `<package.json path>: <what is wrong>
 * (<rule>)`.
 */
export const manifestProblems = (workspace: Workspace): string[] => {
  const at = workspace.manifestPath
  const tc96 = workspace.tc96
  if (tc96 === undefined) return [`${at}: no tc96 manifest (B1: every workspace declares tc96)`]
  if (!isObject(tc96)) return [`${at}: tc96 is not an object (B1)`]

  const problems: string[] = []
  for (const key of Object.keys(tc96)) {
    if (!MANIFEST_FIELDS.includes(key)) problems.push(`${at}: tc96.${key} is not a manifest field (B1)`)
  }

  if (!('family' in tc96)) {
    problems.push(`${at}: no tc96.family (B1: family is explicit, null for a workspace of no family)`)
  } else if (tc96.family !== null && (typeof tc96.family !== 'string' || tc96.family === '')) {
    problems.push(`${at}: tc96.family is neither a family name nor null (B1)`)
  }

  if (tc96.kind === undefined) problems.push(`${at}: no tc96.kind (B1: every workspace has a kind)`)
  else if (!KINDS.includes(tc96.kind as Tc96Kind)) {
    problems.push(`${at}: tc96.kind ${JSON.stringify(tc96.kind)} is not one of ${list(KINDS)} (B1)`)
  }

  const forbidden = tc96.forbidden
  if (forbidden !== undefined && (!Array.isArray(forbidden) || !forbidden.every((f) => typeof f === 'string'))) {
    problems.push(`${at}: tc96.forbidden is not a list of npm names (B1)`)
  }

  const platform = tc96.platform
  if (platform !== undefined && !isObject(platform)) problems.push(`${at}: tc96.platform is not an object (B1)`)
  const platforms = isObject(platform) ? platform : {}
  for (const [entry, value] of Object.entries(platforms)) {
    if (!PLATFORMS.includes(value as Tc96Platform)) {
      problems.push(
        `${at}: tc96.platform ${JSON.stringify(entry)} is ${JSON.stringify(value)}, not one of ${list(PLATFORMS)} (B1)`,
      )
    }
  }

  if (PLATFORM_KINDS.includes(tc96.kind as Tc96Kind)) {
    // Without `exports` a consumer may import any file, and no entry would answer to its platform (B9).
    if (workspace.exports.length === 0) {
      problems.push(
        `${at}: a ${String(tc96.kind)} without an exports field (B1: every entry is declared, with its platform)`,
      )
    }
    for (const entry of workspace.exports) {
      if (!(entry in platforms))
        problems.push(`${at}: exports entry ${JSON.stringify(entry)} has no tc96.platform (B1)`)
    }
  }
  for (const entry of Object.keys(platforms)) {
    if (!workspace.exports.includes(entry)) {
      problems.push(`${at}: tc96.platform ${JSON.stringify(entry)} has no exports entry (B1)`)
    }
  }
  return problems
}

/** The manifest of a workspace `manifestProblems` accepts; throws for any other. */
export const manifestOf = (workspace: Workspace): Tc96Manifest => {
  const problems = manifestProblems(workspace)
  if (problems.length > 0) throw new Error(problems.join('\n'))
  return workspace.tc96 as Tc96Manifest
}

/** Every package name the workspace declares, in any dependency field. */
export const declaredNames = (workspace: Workspace) =>
  new Set([
    ...Object.keys(workspace.dependencies),
    ...Object.keys(workspace.peerDependencies),
    ...Object.keys(workspace.devDependencies),
    ...Object.keys(workspace.optionalDependencies),
  ])
