import { posix } from 'node:path'
import { importsOf } from './import-scan'

/**
 * Which source files make up an `exports` entry, over a map of source text by path (`/` separators): the entry's own
 * file, and every file it reaches through relative imports. `@tc96/boundaries` reads the whole repository through it
 * (B9), `checkEntries` one package.
 */

export const SOURCE_EXTENSIONS = ['.ts', '.tsx', '.mts', '.cts', '.js', '.mjs']

/**
 * The file of an entry's source under `<dir>/src` (`dir` `''` for paths relative to the package): `.` →
 * `src/index.ts`, `./x` → `src/x/index.ts` or `src/x.ts`.
 */
export const entrySource = (files: Record<string, string>, dir: string, entry: string) => {
  const stem = entry === '.' ? 'index' : entry.slice(2)
  const src = dir === '' ? 'src' : `${dir}/src`
  const candidates = [`${src}/${stem}`, `${src}/${stem}/index`]
  return candidates.flatMap((base) => SOURCE_EXTENSIONS.map((ext) => base + ext)).find((path) => path in files)
}

const resolveRelative = (files: Record<string, string>, file: string, specifier: string) => {
  const base = posix.normalize(posix.join(posix.dirname(file), specifier))
  const stem = base.replace(/\.(?:[cm]?js)$/, '')
  const candidates = [
    base,
    ...SOURCE_EXTENSIONS.map((ext) => stem + ext),
    ...SOURCE_EXTENSIONS.map((ext) => `${base}/index${ext}`),
  ]
  return candidates.find((path) => path in files)
}

/** The source files an entry reaches through relative imports, the entry file first. */
export const entryFiles = (files: Record<string, string>, start: string) => {
  const seen = new Set([start])
  const queue = [start]
  for (let file = queue.shift(); file !== undefined; file = queue.shift()) {
    for (const { specifier } of importsOf(files[file] ?? '')) {
      if (!specifier.startsWith('.')) continue
      const next = resolveRelative(files, file, specifier)
      if (next !== undefined && !seen.has(next)) {
        seen.add(next)
        queue.push(next)
      }
    }
  }
  return [...seen]
}
