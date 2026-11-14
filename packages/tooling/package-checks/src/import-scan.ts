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

type LocatedImport = ImportUse & { index: number }

const locatedImportsOf = (code: string): LocatedImport[] => [
  ...Array.from(code.matchAll(STATEMENT), (match) => ({
    specifier: match[3] ?? '',
    typeOnly: match[1] !== undefined,
    index: match.index,
  })),
  ...Array.from(code.matchAll(BARE), (match) => ({ specifier: match[2] ?? '', typeOnly: false, index: match.index })),
  ...Array.from(code.matchAll(IMPORT_EQUALS), (match) => ({
    specifier: match[3] ?? '',
    typeOnly: match[1] !== undefined,
    index: match.index,
  })),
  ...Array.from(code.matchAll(REQUIRE), (match) => ({
    specifier: match[2] ?? '',
    typeOnly: false,
    index: match.index,
  })),
]

const strip = ({ specifier, typeOnly }: LocatedImport): ImportUse => ({ specifier, typeOnly })

export const importsOf = (code: string): ImportUse[] => locatedImportsOf(code).map(strip)

/**
 * Where the string and template literals of `code` start and end (`[start, end)`), skipping comments; a template's
 * `${…}` is code again. A regex literal that holds a quote can mislead it: none of the sources it reads has one.
 */
export const stringRangesOf = (code: string): [number, number][] => {
  const ranges: [number, number][] = []
  // A stack of the open contexts: `code` (with its brace depth, inside a `${…}`) or a template literal.
  const stack: ({ kind: 'code'; depth: number } | { kind: 'template'; start: number })[] = [{ kind: 'code', depth: 0 }]
  for (let i = 0; i < code.length; i++) {
    const top = stack[stack.length - 1]
    const char = code[i]
    if (top?.kind === 'template') {
      if (char === '\\') i++
      else if (char === '`') {
        ranges.push([top.start, i + 1])
        stack.pop()
      } else if (char === '$' && code[i + 1] === '{') {
        ranges.push([top.start, i])
        stack.push({ kind: 'code', depth: 0 })
        i++
      }
      continue
    }
    if (char === '/' && code[i + 1] === '/') i = code.indexOf('\n', i) === -1 ? code.length : code.indexOf('\n', i)
    else if (char === '/' && code[i + 1] === '*')
      i = code.indexOf('*/', i + 2) === -1 ? code.length : code.indexOf('*/', i + 2) + 1
    else if (char === "'" || char === '"') {
      let end = i + 1
      while (end < code.length && code[end] !== char && code[end] !== '\n') end += code[end] === '\\' ? 2 : 1
      ranges.push([i, end + 1])
      i = end
    } else if (char === '`') stack.push({ kind: 'template', start: i })
    else if (top?.kind === 'code' && stack.length > 1 && char === '{') top.depth++
    else if (top?.kind === 'code' && stack.length > 1 && char === '}') {
      if (top.depth > 0) top.depth--
      else {
        stack.pop()
        const template = stack[stack.length - 1]
        if (template?.kind === 'template') template.start = i
      }
    }
  }
  return ranges
}

/**
 * The imports of `code` that are code, not text: `importsOf` minus the matches that start inside a string or template
 * literal. The tests read through it, since they quote forbidden imports as fixtures (`` `import { Button } from
 * '@tc96/ui/button'` ``); `importsOf` keeps counting strings for `src/**`.
 */
export const codeImportsOf = (code: string): ImportUse[] => {
  const ranges = stringRangesOf(code)
  return locatedImportsOf(code)
    .filter(({ index }) => !ranges.some(([start, end]) => index >= start && index < end))
    .map(strip)
}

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
