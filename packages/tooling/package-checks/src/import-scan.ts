import { builtinModules } from 'node:module'

/**
 * The import reading of the boundary rules, kept from the former `scripts/boundaries.test.ts` and from each package's
 * `test/entries.test.ts`: it reads the source text, so a type-only import counts (the rules are about the dependency,
 * not only about what reaches the bundle) and so does a specifier inside a string literal. The one scanner of the
 * repository: `checkEntries` reads through it, and so will the boundaries runner.
 */

export type ImportUse = { specifier: string; typeOnly: boolean }

// Every import and export statement with a from clause (`typeOnly` for `import type` and `export type`), plus the
// side-effect import and the dynamic import (comments allowed before the specifier), which always load a value; the
// CommonJS `require(…)` and TypeScript's `import x = require(…)` (`typeOnly` for `import type x = require(…)`).
const COMMENTS = String.raw`(?:\/\*[\s\S]*?\*\/\s*|\/\/[^\n]*\n\s*)*`
const STATEMENT = /\b(?:import|export)\s+(type\s+)?[^'";]*?\bfrom\s*(['"])([^'"]+)\2/g
const BARE = new RegExp(String.raw`\bimport\s*(?:\(\s*${COMMENTS})?(['"])([^'"]+)\1`, 'g')
const IMPORT_EQUALS = new RegExp(
  String.raw`\bimport\s+(type\s+)?[\w$]+\s*=\s*require\s*\(\s*${COMMENTS}(['"])([^'"]+)\2`,
  'g',
)
const REQUIRE = new RegExp(
  String.raw`(?<!\bimport\s+(?:type\s+)?[\w$]+\s*=\s*)\brequire\s*\(\s*${COMMENTS}(['"])([^'"]+)\1`,
  'g',
)

export const importsOf = (code: string): ImportUse[] => [
  ...Array.from(code.matchAll(STATEMENT), (match) => ({ specifier: match[3] ?? '', typeOnly: match[1] !== undefined })),
  ...Array.from(code.matchAll(BARE), (match) => ({ specifier: match[2] ?? '', typeOnly: false })),
  ...Array.from(code.matchAll(IMPORT_EQUALS), (match) => ({
    specifier: match[3] ?? '',
    typeOnly: match[1] !== undefined,
  })),
  ...Array.from(code.matchAll(REQUIRE), (match) => ({ specifier: match[2] ?? '', typeOnly: false })),
]

/** `@scope/name/sub` → `@scope/name`, `name/sub` → `name`. */
export const packageOf = (specifier: string) =>
  specifier
    .split('/')
    .slice(0, specifier.startsWith('@') ? 2 : 1)
    .join('/')

/** A path, not a package: `./x`, `../x` or `/x`. */
export const isPathSpecifier = (specifier: string) => specifier.startsWith('.') || specifier.startsWith('/')

/** `bun` and its `bun:*` modules. */
export const isBunModule = (specifier: string) => specifier === 'bun' || specifier.startsWith('bun:')

// Bun's `builtinModules` also lists its own modules and the npm names it ships a polyfill for (`undici`, `ws`): only
// the Node built-ins stay, so `fs` and `fs/promises` count as `node:fs` and an npm `ws` does not.
const NOT_NODE = new Set(['undici', 'ws'])
const NODE_BUILTINS = new Set(
  builtinModules.filter((name) => !isBunModule(name) && !name.startsWith('node:') && !NOT_NODE.has(name)),
)

/** `node:*`, or a Node built-in without the prefix (`fs`, `path/posix`). */
export const isNodeBuiltin = (specifier: string) =>
  specifier.startsWith('node:') || NODE_BUILTINS.has(packageOf(specifier))

/** A module the runtime provides: never a package to declare. */
export const isRuntimeModule = (specifier: string) => isNodeBuiltin(specifier) || isBunModule(specifier)
