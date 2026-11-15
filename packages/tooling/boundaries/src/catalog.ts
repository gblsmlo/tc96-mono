import { readWorkspaces } from '@tc96/package-checks'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

/**
 * B16, the root catalog (ADR-0010): one version of each shared library, declared in one place.
 * - a third-party dependency declared by two or more workspaces, in any dependency field (peers included), is
 *   `catalog:` in every one of them;
 * - there is one catalog, the top-level `catalog` of the root `package.json`: no `catalogs` (named catalogs), no
 *   `workspaces.catalog`, no `catalog:<name>` reference, and no `catalog`, `catalogs`, `overrides` or `resolutions` in a
 *   workspace, where Bun does not honour them; the root is no workspace and declares no dependency field (BUN-PKG-12);
 * - every catalog entry is an exact version, and is used: by a workspace's `catalog:`, or by a root `catalog:`
 *   (`overrides.vite`); a `catalog:` names an entry that exists;
 * - every catalog package resolves to exactly one version in `bun.lock`, the catalog's: with `linker = "hoisted"` a
 *   transitive dependency may still pull a second copy, and the fix is a root `overrides` entry with the value
 *   `catalog:`. An entry that only optional peers use may be absent, since Bun does not install an optional peer.
 */

type Json = Record<string, unknown>

/** The dependency fields of a manifest that a `catalog:` may appear in. */
export const CATALOG_FIELDS = ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies'] as const
/** The root fields whose `catalog:` values count as a use of the catalog (the root declares no dependency field). */
const ROOT_FIELDS = ['overrides', 'resolutions'] as const
/** The fields Bun honours only at the root. */
const ROOT_ONLY = ['catalog', 'catalogs', 'overrides', 'resolutions'] as const

export const CATALOG_SPEC = 'catalog:'

// An exact semver: `1.2.3`, `1.2.3-beta.1`, `3.0.260610-beta`; no range, tag, alias or protocol.
const EXACT = /^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?(\+[0-9A-Za-z.-]+)?$/

const objectOr = (value: unknown): Json =>
  typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Json) : {}

const stringsOf = (value: unknown): Record<string, string> =>
  Object.fromEntries(
    Object.entries(objectOr(value)).filter((entry): entry is [string, string] => typeof entry[1] === 'string'),
  )

const readJson = (path: string) => JSON.parse(readFileSync(path, 'utf8')) as Json

/** The version of each package `bun.lock` resolves, by name (a name with two copies has two versions). */
export const lockedVersions = (lockfile: string): Map<string, Set<string>> => {
  const lock = objectOr(Bun.JSONC.parse(lockfile))
  const versions = new Map<string, Set<string>>()
  for (const entry of Object.values(objectOr(lock.packages))) {
    const id = Array.isArray(entry) ? entry[0] : undefined
    if (typeof id !== 'string') continue
    const at = id.lastIndexOf('@')
    if (at <= 0) continue
    const name = id.slice(0, at)
    const version = id.slice(at + 1)
    if (version.startsWith('workspace:')) continue
    versions.set(name, (versions.get(name) ?? new Set()).add(version))
  }
  return versions
}

/** B16 for a repository root, as violations: `<file>: <field> (…, B16)`. A repository with no `bun.lock` skips the lockfile part. */
export const catalogViolations = (root: string): string[] => {
  const rootManifest = readJson(join(root, 'package.json'))
  const catalog = stringsOf(rootManifest.catalog)
  const workspaces = readWorkspaces(root)
  const internal = new Set(workspaces.map(({ name }) => name))
  const manifests = workspaces.map((workspace) => ({
    path: workspace.manifestPath,
    json: readJson(join(root, workspace.manifestPath)),
  }))
  const violations: string[] = []

  // One catalog, at the top level of the root.
  if (rootManifest.catalogs !== undefined) {
    violations.push('package.json: catalogs (one default catalog, the top-level catalog: no named catalog, B16)')
  }
  const rootWorkspaces = objectOr(rootManifest.workspaces)
  for (const field of ['catalog', 'catalogs'] as const) {
    if (rootWorkspaces[field] !== undefined) {
      violations.push(`package.json: workspaces.${field} (the catalog is the top-level catalog of the root, B16)`)
    }
  }
  for (const field of CATALOG_FIELDS) {
    if (rootManifest[field] !== undefined) {
      violations.push(
        `package.json: ${field} (the root is no workspace and declares no dependency: catalog and overrides only, B16)`,
      )
    }
  }
  for (const { path, json } of manifests) {
    for (const field of ROOT_ONLY) {
      if (json[field] !== undefined) violations.push(`${path}: ${field} (only the root package.json declares it, B16)`)
    }
  }

  // Exact versions only.
  for (const [name, version] of Object.entries(catalog)) {
    if (!EXACT.test(version)) {
      violations.push(`package.json: catalog.${name} is ${JSON.stringify(version)}, not an exact version (B16)`)
    }
  }

  // Every catalog: reference names the default catalog and an entry it has; who uses each entry, and which uses make
  // Bun install it (every workspace field but an optional peer).
  const used = new Set<string>()
  const installed = new Set<string>()
  const references = [
    { path: 'package.json', fields: ROOT_FIELDS, json: rootManifest, installs: false },
    ...manifests.map(({ path, json }) => ({ path, fields: CATALOG_FIELDS, json, installs: true })),
  ]
  for (const { path, fields, json, installs } of references) {
    const peersMeta = objectOr(json.peerDependenciesMeta)
    for (const field of fields) {
      for (const [name, spec] of Object.entries(stringsOf(json[field]))) {
        if (!spec.startsWith('catalog:')) continue
        if (spec !== CATALOG_SPEC) {
          violations.push(`${path}: ${field}.${name} is ${JSON.stringify(spec)} (only the default catalog:, B16)`)
        } else if (!(name in catalog)) {
          violations.push(`${path}: ${field}.${name} is catalog: with no entry in the root catalog (B16)`)
        }
        used.add(name)
        const optionalPeer = field === 'peerDependencies' && objectOr(peersMeta[name]).optional === true
        if (installs && !optionalPeer) installed.add(name)
      }
    }
  }
  for (const name of Object.keys(catalog)) {
    if (!used.has(name)) violations.push(`package.json: catalog.${name} is used by no workspace (B16)`)
  }

  // A third-party dependency declared by two or more workspaces is catalog: in every one.
  const declarers = new Map<string, Set<string>>()
  for (const { path, json } of manifests) {
    for (const field of CATALOG_FIELDS) {
      for (const name of Object.keys(stringsOf(json[field]))) {
        if (!internal.has(name)) declarers.set(name, (declarers.get(name) ?? new Set()).add(path))
      }
    }
  }
  for (const { path, json } of manifests) {
    for (const field of CATALOG_FIELDS) {
      for (const [name, spec] of Object.entries(stringsOf(json[field]))) {
        const count = declarers.get(name)?.size ?? 0
        if (count >= 2 && !spec.startsWith('catalog:')) {
          violations.push(
            `${path}: ${field}.${name} is ${JSON.stringify(spec)}, declared by ${count} workspaces: use catalog: (B16)`,
          )
        }
      }
    }
  }

  // One resolved copy of each catalog package, at the catalog's version.
  const lockPath = join(root, 'bun.lock')
  if (existsSync(lockPath)) {
    const locked = lockedVersions(readFileSync(lockPath, 'utf8'))
    for (const [name, version] of Object.entries(catalog)) {
      const resolved = [...(locked.get(name) ?? [])].sort()
      if (resolved.length === 0 && installed.has(name)) {
        violations.push(`package.json: catalog.${name} is not in bun.lock: run bun install (B16)`)
      } else if (resolved.length > 1) {
        violations.push(
          `bun.lock: ${name} resolves to ${resolved.join(', ')} (one hoisted copy: add overrides.${name} = "catalog:" to the root, B16)`,
        )
      } else if (resolved.length === 1 && resolved[0] !== version) {
        violations.push(
          `bun.lock: ${name} resolves to ${resolved[0]}, not the catalog's ${version}: run bun install (B16)`,
        )
      }
    }
  }
  return violations
}
