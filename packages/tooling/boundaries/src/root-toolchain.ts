import { readWorkspaces } from '@tc96/package-checks'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

/**
 * B12, the root of the template (ADR-0008, ADR-0007 invariant 6):
 * - no Vite+: no `vite-plus` nor `@voidzero-dev/*` anywhere a version can hide in the root `package.json`, no `vite`
 *   aliased to one of them (`npm:@voidzero-dev/vite-plus-core@…`), and no `vite.config.*` at the root. The upstream
 *   `vite` stays allowed in `catalog` and `overrides`: the admin and the web bundle with it;
 * - no workspace either declares `vite-plus` or `@voidzero-dev/*`, or aliases `vite` to one of them;
 * - no vendored package: no `vendor/` folder, and no `file:` tarball in a dependency or an override, of the root or of
 *   any workspace.
 */

const DEPENDENCY_FIELDS = [
  'dependencies',
  'devDependencies',
  'peerDependencies',
  'optionalDependencies',
  'overrides',
  'resolutions',
  'catalog',
]
export const VITE_CONFIGS = ['ts', 'mts', 'js', 'mjs'].map((ext) => `vite.config.${ext}`)

type Json = Record<string, unknown>

const objectOr = (value: unknown): Json =>
  typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Json) : {}

const isViteplus = (name: string, version: unknown) =>
  name === 'vite-plus' ||
  name.startsWith('@voidzero-dev/') ||
  (typeof version === 'string' && /(^|[:@/])@?voidzero-dev\/|vite-plus/.test(version))

const isTarball = (version: unknown) => typeof version === 'string' && version.startsWith('file:')

/** Every dependency map of a manifest, by its field path (catalogs included). */
const dependencyMaps = (manifest: Json): [string, Json][] => {
  const workspaces = objectOr(manifest.workspaces)
  return [
    ...DEPENDENCY_FIELDS.map((field): [string, Json] => [field, objectOr(manifest[field])]),
    ['workspaces.catalog', objectOr(workspaces.catalog)],
    ...Object.entries(objectOr(manifest.catalogs)).map(([name, map]): [string, Json] => [
      `catalogs.${name}`,
      objectOr(map),
    ]),
    ...Object.entries(objectOr(workspaces.catalogs)).map(([name, map]): [string, Json] => [
      `workspaces.catalogs.${name}`,
      objectOr(map),
    ]),
  ]
}

/** Every `<field>.<name>` of the root manifest that names or aliases Vite+. */
export const toolchainLeftovers = (manifest: Json): string[] =>
  dependencyMaps(manifest).flatMap(([field, map]) =>
    Object.entries(map)
      .filter(([name, version]) => isViteplus(name, version))
      .map(([name]) => `${field}.${name}`),
  )

/** Every `<field>.<name>` of a manifest whose version is a `file:` tarball. */
export const tarballDependencies = (manifest: Json): string[] =>
  dependencyMaps(manifest).flatMap(([field, map]) =>
    Object.entries(map)
      .filter(([, version]) => isTarball(version))
      .map(([name]) => `${field}.${name}`),
  )

/** B12 for a repository root, as violations: `<package.json path>: <field> (…)`, `<file or folder> (…)`. */
export const rootToolchainViolations = (root: string): string[] => {
  const manifest = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as Json
  const workspaceManifests = readWorkspaces(root).map((workspace): [string, Json] => [
    workspace.manifestPath,
    JSON.parse(readFileSync(join(root, workspace.manifestPath), 'utf8')) as Json,
  ])
  const workspaceViolations = workspaceManifests.flatMap(([path, json]) => [
    ...toolchainLeftovers(json).map((field) => `${path}: ${field} (no workspace carries Vite+, B12)`),
    ...tarballDependencies(json).map((field) => `${path}: ${field} (no file: tarball, a package is a workspace, B12)`),
  ])
  return [
    ...toolchainLeftovers(manifest).map((field) => `package.json: ${field} (the root carries no Vite+, B12)`),
    ...VITE_CONFIGS.filter((file) => existsSync(join(root, file))).map(
      (file) => `${file}: exists (the root carries no Vite+, B12)`,
    ),
    ...tarballDependencies(manifest).map(
      (field) => `package.json: ${field} (no file: tarball, a package is a workspace, B12)`,
    ),
    ...workspaceViolations,
    ...(existsSync(join(root, 'vendor')) ? ['vendor/: exists (no vendored package, B12)'] : []),
  ]
}
