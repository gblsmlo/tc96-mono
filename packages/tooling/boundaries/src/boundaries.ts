import { posix } from 'node:path'
import {
  codeImportsOf,
  entryFiles,
  importsOf,
  isPathSpecifier,
  isRuntimeModule,
  manifestOf,
  manifestProblems,
  packageOf,
  platformOffences,
  sourceOfExport,
  type Tc96Kind,
  type Tc96Manifest,
  type Workspace,
  declaredNames,
} from '@tc96/package-checks'
import type { Repository } from './repository'

/**
 * The dependency rules of the template (`.specs/TEMPLATE.md` section 5, item 5 of TPL-01), read from the `tc96`
 * manifests: B1 the manifest, B2 the matrix, B3 every import declared, B4 an acyclic declared graph, B5 sdk and client
 * never import each other, B6 no import across two families, B7 kits and runners off the runtime graph, B8 nobody
 * imports a runner, B9 the platform of each entry, B11 `tc96.forbidden` (imported or declared), B15 the feature
 * boundaries inside an app. Each violation reads `<file or package.json>: <specifier or what is wrong> (<rule>)`.
 *
 * `src/**` and `test/**` answer to the same import rules, with three allowances for tests: a kit (declared in
 * `devDependencies`), an sdk's runtime import of infra (a test is where the tables are injected), and an infra's
 * runtime import of a domain (a test is where a store is composed with the use-cases it serves). A test is read
 * without its string and template literals (`codeImportsOf`), because the entries tests quote forbidden imports as
 * fixtures; `src/**` is read as text, strings included. A relative import never leaves its workspace. An `.astro` file
 * is read by its frontmatter, the script between its two `---` fences.
 *
 * The three rules of the former root `vite.config.ts` lint block are B2 here: nobody imports an `app` (MONO-02, but
 * an app may `import type` another, as the admin takes `type App` from the api); `infra` reaches a `domain` only with
 * `import type`; and `infra` never imports the auth family (`contract`, `sdk`, `client`).
 *
 * ADR-0011 inverted the edge between `domain` and `infra`: the domain declares its ports and imports no infra, and an
 * infra store implements a port, so it imports the domain's types (declared in `devDependencies`).
 */

/** What a `src/**` of each kind may import (a closed list); "below in the family" is B4 plus B6. */
export const MATRIX: Record<Tc96Kind, readonly Tc96Kind[]> = {
  app: ['domain', 'infra', 'contract', 'sdk', 'client', 'ui'],
  domain: ['contract'],
  infra: ['infra'],
  contract: [],
  sdk: ['contract', 'sdk'],
  client: ['contract', 'client'],
  ui: ['ui'],
  runner: ['domain', 'infra', 'contract', 'sdk', 'client', 'ui', 'kit'],
  kit: ['contract', 'kit'],
}

const TOOLING: readonly Tc96Kind[] = ['kit', 'runner']

type Member = { workspace: Workspace; manifest: Tc96Manifest }

type Located = { member: Member; area: 'src' | 'test' }

const unique = (values: string[]) => [...new Set(values)]

const isDeclaredValue = (workspace: Workspace, name: string) =>
  name in workspace.dependencies || name in workspace.peerDependencies || name in workspace.optionalDependencies

// The virtual modules of the frameworks of the template, never a package to declare: Astro's (`astro:content`,
// `astro:env/client`). `bun:` and `node:` are runtime modules (`isRuntimeModule`). None is imported today.
const VIRTUAL_PREFIXES = ['astro:']
const isVirtualModule = (specifier: string) => VIRTUAL_PREFIXES.some((prefix) => specifier.startsWith(prefix))

// The opening fence, the script (absent when the frontmatter is empty) and the first closing fence; a fence may carry
// trailing blanks, and a leading BOM or blank line is skipped (`\s`).
const ASTRO_FRONTMATTER = /^\s*---[ \t]*\r?\n(?:([\s\S]*?)\r?\n)??---[ \t]*(?:\r?\n|$)/

/** The frontmatter of an `.astro` file, the script between its two `---` fences: the rest is template, not imports. */
export const astroFrontmatterOf = (code: string): string => ASTRO_FRONTMATTER.exec(code)?.[1] ?? ''

/** The text whose imports count: the whole file, or the frontmatter of an `.astro` one. */
const scriptOf = (file: string, code: string) => (file.endsWith('.astro') ? astroFrontmatterOf(code) : code)

const FEATURES = 'src/features/'
const featureOf = (path: string) => (path.startsWith(FEATURES) ? path.slice(FEATURES.length).split('/')[0] : undefined)

/**
 * B15 (REACT-ARCH-05 and -06), for a path relative to an app's folder importing another: `src/components/**` never
 * imports `src/features/**`, and from outside a feature, `src/features/<name>` is reached only through its `index.ts`.
 * `undefined` when the import holds.
 */
export const featureBoundaryViolation = (from: string, to: string): string | undefined => {
  if (from.startsWith('src/components/') && (to === 'src/features' || to.startsWith(FEATURES))) {
    return 'src/components/** never imports src/features/**, B15'
  }
  const feature = featureOf(to)
  if (!feature || feature === featureOf(from)) return undefined
  const inside = to.slice(`${FEATURES}${feature}`.length).replace(/^\//, '')
  return /^(?:index(?:\.[cm]?[jt]sx?)?)?$/.test(inside)
    ? undefined
    : `a feature is imported only through its index.ts: ${FEATURES}${feature}, B15`
}

/** The members whose manifest is valid: the rules below read only those (B1 reports the rest). */
export const membersOf = (repository: Repository): Member[] =>
  repository.workspaces
    .filter((workspace) => manifestProblems(workspace).length === 0)
    .map((workspace) => ({ workspace, manifest: manifestOf(workspace) }))

const locate = (members: Member[], file: string): Located | undefined => {
  const member = members
    .filter(({ workspace }) => file.startsWith(`${workspace.dir}/`))
    .sort((a, b) => b.workspace.dir.length - a.workspace.dir.length)[0]
  if (member === undefined) return undefined
  const area = file.slice(member.workspace.dir.length + 1).split('/')[0]
  return area === 'src' || area === 'test' ? { member, area } : undefined
}

/** The violations of one file's imports (every rule but B4, B7 on manifests, and B9). */
const importViolations = (
  repository: Repository,
  byName: Map<string, Member>,
  file: string,
  { member, area }: Located,
): string[] => {
  const { workspace: source, manifest: from } = member
  const violations: string[] = []
  const at = (specifier: string, rule: string) => violations.push(`${file}: ${specifier} (${rule})`)
  const tooling = TOOLING.includes(from.kind)
  const code = scriptOf(file, repository.files[file] ?? '')
  const test = area === 'test'

  for (const { specifier, typeOnly } of test ? codeImportsOf(code) : importsOf(code)) {
    if (isRuntimeModule(specifier) || isVirtualModule(specifier)) continue

    // A relative path is resolved against its file: `../../../apps/api/src/app` from infra is an app import in disguise.
    if (isPathSpecifier(specifier)) {
      const target = specifier.startsWith('/') ? specifier : posix.join(posix.dirname(file), specifier)
      if (!target.startsWith(`${source.dir}/`)) {
        at(specifier, `relative import leaves the workspace ${source.dir}: import the package by its name, B2`)
      } else if (from.kind === 'app' && !test) {
        // test/** may reach a feature's private module on purpose, to test it alone.
        const inside = (path: string) => path.slice(source.dir.length + 1).replace(/\/$/, '')
        const feature = featureBoundaryViolation(inside(file), inside(target))
        if (feature !== undefined) at(specifier, feature)
      }
      continue
    }

    const name = packageOf(specifier)
    if (name === source.name) continue
    const to = byName.get(name)?.manifest

    if (to?.kind === 'runner') at(specifier, 'nobody imports a runner, B8')

    // B3: in src/**, a value import needs dependencies or peerDependencies and a type-only import may use a
    // devDependency; a test may import anything its package.json declares.
    if (
      test
        ? !declaredNames(source).has(name)
        : !isDeclaredValue(source, name) && !(typeOnly && name in source.devDependencies)
    ) {
      at(
        specifier,
        test
          ? `not declared in any dependency field of ${source.name}, B3`
          : typeOnly
            ? `not declared in ${source.name}: a type import needs dependencies, peerDependencies or devDependencies, B3`
            : `not declared in dependencies or peerDependencies of ${source.name}, B3`,
      )
    }

    if (!test && from.forbidden?.includes(name))
      at(specifier, `${source.name} never imports ${name}, tc96.forbidden B11`)

    if (to === undefined || to.kind === 'runner') continue

    if (to.kind === 'kit' && !tooling) {
      if (!test) at(specifier, `a kit is imported only from test/** of ${source.name}, B7`)
      else if (!(name in source.devDependencies))
        at(specifier, `a kit in test/** is a devDependency of ${source.name}, B7`)
    } else if ((from.kind === 'sdk' && to.kind === 'client') || (from.kind === 'client' && to.kind === 'sdk')) {
      at(specifier, `sdk and client never import each other: ${from.kind} → ${to.kind}, B5`)
    } else if (to.kind === 'app') {
      // MONO-02: between apps only a whole `import type` statement, which leaves nothing at runtime.
      if (from.kind !== 'app' || !typeOnly) {
        at(
          specifier,
          `nobody imports an app${from.kind === 'app' ? ' but with a whole import type' : ''}, B2 (MONO-02)`,
        )
      }
    } else if (from.kind === 'sdk' && to.kind === 'infra') {
      // Decided in the phase 2 review: an sdk takes the tables by injection, so infra reaches its src/** as types only;
      // its tests build the database they inject (`createTestDb`), declared in devDependencies.
      if (!test && (!typeOnly || !(name in source.devDependencies))) {
        at(specifier, 'an sdk imports infra only with import type, declared in devDependencies, B2')
      }
    } else if (from.kind === 'infra' && to.kind === 'domain') {
      // ADR-0011: the domain declares its ports and infra implements them, so infra reaches a domain's src/** as types
      // only; its tests compose the store with the domain's use-cases, declared in devDependencies.
      if (!test && (!typeOnly || !(name in source.devDependencies))) {
        at(specifier, 'infra imports a domain only with import type, declared in devDependencies, B2')
      }
    } else if (!MATRIX[from.kind].includes(to.kind)) at(specifier, `B2: ${from.kind} never imports ${to.kind}`)

    if (from.family !== null && to.family !== null && from.family !== to.family) {
      at(specifier, `${area} never imports another family: ${from.family} → ${to.family}, B6`)
    }
  }
  return violations
}

/** B9: every file an entry reaches uses only what the entry's platform allows. */
const platformViolations = (repository: Repository, { workspace, manifest }: Member): string[] => {
  const violations: string[] = []
  for (const [entry, platform] of Object.entries(manifest.platform ?? {})) {
    const source = sourceOfExport(workspace.exportPaths[entry])
    const start = source === undefined ? undefined : `${workspace.dir}/${source}`
    if (start === undefined || !(start in repository.files)) {
      violations.push(`${workspace.manifestPath}: exports entry ${JSON.stringify(entry)} has no source under src/ (B9)`)
      continue
    }
    for (const file of entryFiles(repository.files, start)) {
      const loader = file.endsWith('x') ? 'tsx' : 'ts'
      for (const { token, reason } of platformOffences(platform, repository.files[file] ?? '', loader)) {
        violations.push(
          `${file}: ${token} (entry ${JSON.stringify(entry)} of ${workspace.name} is ${platform}: ${reason}, B9)`,
        )
      }
    }
  }
  return violations
}

const RUNTIME_FIELDS = ['dependencies', 'peerDependencies', 'optionalDependencies'] as const
const ALL_FIELDS = [...RUNTIME_FIELDS, 'devDependencies'] as const

/**
 * B7, B8 and B11 on the manifests: no kit in the runtime graph of a workspace that is not tooling, no runner anywhere,
 * and no `tc96.forbidden` name in any dependency field.
 */
const declarationViolations = (byName: Map<string, Member>, { workspace, manifest }: Member): string[] => {
  const violations: string[] = []
  for (const field of ALL_FIELDS) {
    for (const name of Object.keys(workspace[field])) {
      if (manifest.forbidden?.includes(name)) {
        violations.push(
          `${workspace.manifestPath}: ${name} in ${field} (${workspace.name} never declares it, tc96.forbidden B11)`,
        )
      }
      const target = byName.get(name)
      if (target === undefined || name === workspace.name) continue
      if (target.manifest.kind === 'runner') {
        violations.push(`${workspace.manifestPath}: ${name} in ${field} (nobody depends on a runner, B8)`)
      } else if (target.manifest.kind === 'kit' && !TOOLING.includes(manifest.kind) && field !== 'devDependencies') {
        violations.push(
          `${workspace.manifestPath}: ${name} in ${field} (a kit is only a devDependency of a workspace that is not tooling, B7)`,
        )
      }
    }
  }
  return violations
}

/**
 * B4: the graph of every dependency field between workspaces has no cycle, `devDependencies` included: since ADR-0011
 * infra declares the domains it implements there, and a domain that declared that infra back would close a cycle.
 */
const cycleViolations = (members: Member[], byName: Map<string, Member>): string[] => {
  const edges = new Map(
    members.map(({ workspace }) => [
      workspace.name,
      ALL_FIELDS.flatMap((field) => Object.keys(workspace[field]))
        .filter((name) => byName.has(name) && name !== workspace.name)
        .sort(),
    ]),
  )
  const cycles = new Map<string, string[]>()
  const state = new Map<string, 'open' | 'done'>()
  const path: string[] = []
  const visit = (name: string) => {
    state.set(name, 'open')
    path.push(name)
    for (const next of edges.get(name) ?? []) {
      if (state.get(next) === 'open') {
        const cycle = path.slice(path.indexOf(next))
        // One report per cycle, whatever node the search entered it from: rotate to the smallest name.
        const start = cycle.indexOf([...cycle].sort()[0] ?? '')
        const rotated = [...cycle.slice(start), ...cycle.slice(0, start)]
        cycles.set(rotated.join(' → '), rotated)
      } else if (state.get(next) === undefined) visit(next)
    }
    path.pop()
    state.set(name, 'done')
  }
  for (const name of [...edges.keys()].sort()) if (state.get(name) === undefined) visit(name)

  return [...cycles.values()].map((cycle) => {
    const first = byName.get(cycle[0] ?? '')?.workspace.manifestPath ?? ''
    return `${first}: ${[...cycle, cycle[0]].join(' → ')} (the declared graph between workspaces is acyclic, B4)`
  })
}

/**
 * B14 (T48 of CORE-04): a name in `dependencies` of a `packages/auth/*` workspace that no `src/**` file of it imports.
 * Only the auth family: the apps declare packages that only a config file uses (`nitro`, `@astrojs/react`).
 */
const unusedDependencyViolations = (repository: Repository, { workspace }: Member): string[] => {
  if (!workspace.dir.startsWith('packages/auth/')) return []
  const used = new Set(
    Object.entries(repository.files)
      .filter(([file]) => file.startsWith(`${workspace.dir}/src/`))
      .flatMap(([file, code]) => importsOf(scriptOf(file, code)).map(({ specifier }) => packageOf(specifier))),
  )
  return Object.keys(workspace.dependencies)
    .filter((name) => !used.has(name))
    .sort()
    .map((name) => `${workspace.manifestPath}: ${name} in dependencies, imported by no src/** file (B14)`)
}

/** Every violation of B1 to B11, B14 and B15 in a repository; `[]` when it holds. */
export const boundaryViolations = (repository: Repository): string[] => {
  const manifest = repository.workspaces.flatMap(manifestProblems)
  const members = membersOf(repository)
  const byName = new Map(members.map((member) => [member.workspace.name, member]))

  const files = Object.keys(repository.files).sort()
  const imports = files.flatMap((file) => {
    const located = locate(members, file)
    return located === undefined ? [] : importViolations(repository, byName, file, located)
  })

  return unique([
    ...manifest,
    ...members.flatMap((member) => declarationViolations(byName, member)),
    ...cycleViolations(members, byName),
    ...imports,
    ...members.flatMap((member) => platformViolations(repository, member)),
    ...members.flatMap((member) => unusedDependencyViolations(repository, member)),
  ])
}
