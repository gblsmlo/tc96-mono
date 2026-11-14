import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { Glob } from 'bun'
import { readFileSync } from 'node:fs'
import { mkdir, mkdtemp, rm } from 'node:fs/promises'
import { join, relative } from 'node:path'
import { entryFiles } from './entry-files'
import { importsOf, type ImportUse } from './import-scan'
import { parseWorkspace, type Tc96Manifest, type Tc96Platform } from './manifest'
import { platformOffences } from './platform-scan'

/**
 * The entries test of a source workspace (item 6 of TPL-01), one block per `exports` entry:
 * - its `exports` value points at its TypeScript source under `./src/` (no build, no `dist/`);
 * - its source imports its own files by a relative path that never leaves it (no `..`), and from outside only what
 *   `values` allows, plus what `types` allows as `import type`;
 * - the check refuses what the rule forbids (`refuses`, the fixture each package keeps);
 * - its source uses only what its platform allows (B9 of the boundaries rules, the same scan);
 * - the entry bundled with `Bun.build` for its platform's target (`browser` for an `isomorphic` or `browser` entry,
 *   `node` for a `server` one) exports exactly `publicApi`, the same keys as the source, no `undefined` (the guard of
 *   the `export *` barrels), and imports exactly `bundled`.
 */

/** Specifiers by name: `'zod'` is that package alone, `'better-auth/*'` any subpath of it. */
export type Specifiers = readonly string[]

export type EntrySpec = {
  /** The entry's source, relative to the package (`src/index.ts`). Default: the path its `exports` value points at. */
  source?: string
  /** Packages the entry's source may import as values (and therefore as types). */
  values?: Specifiers
  /** Packages it may import only with `import type`. */
  types?: Specifiers
  /** The runtime exports of the built entry, as the README documents them: a new export lands here on purpose. */
  publicApi: readonly string[]
  /** The bare specifiers the built bundle imports, exactly. */
  bundled: readonly string[]
  /** A fixture the check must refuse: its lines, and the offenders in the order the scan reports them. */
  refuses: { code: readonly string[]; offenders: readonly string[] }
}

export type EntriesSpec = {
  /** The package directory (`join(import.meta.dir, '..')` from its `test/entries.test.ts`). */
  root: string
  /** One spec per `exports` entry, by its key (`'.'`, `'./validators'`). */
  entries: Record<string, EntrySpec>
}

/** The `Bun.build` target of each platform. */
export const TARGETS: Record<Tc96Platform, 'browser' | 'node'> = {
  isomorphic: 'browser',
  browser: 'browser',
  server: 'node',
}

const matches = (allowed: Specifiers, specifier: string) =>
  allowed.some((item) => (item.endsWith('/*') ? specifier.startsWith(item.slice(0, -1)) : specifier === item))

// A relative import stays inside the entry: any `..` (`../x`, `./../x`) could reach the tests, another entry or
// another package.
const isRelativeInside = (specifier: string) => specifier.startsWith('./') && !specifier.split('/').includes('..')

/** What a source imports that `spec` does not allow, `type <specifier>` for a type-only import. */
export const entryOffenders = (code: string, { values = [], types = [] }: Pick<EntrySpec, 'values' | 'types'>) =>
  importsOf(code)
    .filter(
      ({ specifier, typeOnly }: ImportUse) =>
        !isRelativeInside(specifier) && !matches(values, specifier) && !(typeOnly && matches(types, specifier)),
    )
    .map(({ specifier, typeOnly }) => (typeOnly ? `type ${specifier}` : specifier))

/** An `exports` value that points at TypeScript source under `./src/`: `./src/index.ts`, `./src/env/index.ts`. */
export const isSourceExport = (path: string | undefined) => path !== undefined && /^\.\/src\/.+\.tsx?$/.test(path)

/** The entry's source relative to the package: `./src/index.ts` → `src/index.ts`. */
export const sourceOfExport = (path: string | undefined) => (path === undefined ? undefined : path.replace(/^\.\//, ''))

const sourceFilesOf = (root: string) => {
  const files: Record<string, string> = {}
  for (const file of new Glob('src/**/*.{ts,tsx,mts,cts,js,mjs}').scanSync({ cwd: root })) {
    files[file] = readFileSync(join(root, file), 'utf8')
  }
  return files
}

// The files of an entry: the folder for `src/<x>/index.*` (an entry per segment, as `schemas`), and what the entry's
// file reaches through relative imports otherwise, `src/index.*` included: a sibling entry (`src/server.ts`) shares
// `src/` with it, and its files answer to their own platform, not to the one of `.`.
export const filesOfEntry = (files: Record<string, string>, source: string) => {
  const folder = source.replace(/\/index\.[^/]+$/, '')
  if (folder !== source && folder !== 'src')
    return Object.keys(files)
      .filter((file) => file.startsWith(`${folder}/`))
      .sort()
  return entryFiles(files, source).sort()
}

export const checkEntries = ({ root, entries }: EntriesSpec): void => {
  const json = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as Record<string, unknown>
  const workspace = parseWorkspace('.', json)
  const platforms = (workspace.tc96 as Tc96Manifest | undefined)?.platform ?? {}
  const files = sourceFilesOf(root)

  describe(`entries of ${workspace.name}`, () => {
    test('the spec covers every entry of exports, no more', () => {
      expect(Object.keys(entries).sort()).toEqual([...workspace.exports].sort())
    })

    for (const [entry, spec] of Object.entries(entries)) {
      const exportPath = workspace.exportPaths[entry]
      const source = spec.source ?? sourceOfExport(exportPath)
      const start = source !== undefined && source in files ? source : undefined
      const own = start === undefined ? [] : filesOfEntry(files, start)
      const platform = platforms[entry]

      describe(`entry ${JSON.stringify(entry)}`, () => {
        test(`its exports value points at its TypeScript source under ./src/ (${exportPath ?? 'none'})`, () => {
          expect(isSourceExport(exportPath)).toBe(true)
        })

        test(`its source imports only what the spec allows, and its own files`, () => {
          expect(start).toBeDefined()
          expect(own).toContain(start ?? `src/<no source for ${entry}>`)
          expect(own.length).toBeGreaterThan(1)
          const offenders = own.flatMap((file) =>
            entryOffenders(files[file] ?? '', spec).map((offender) => `${relative('src', file)}: ${offender}`),
          )
          expect(offenders).toEqual([])
        })

        test('the check refuses what the rule forbids', () => {
          expect(entryOffenders(spec.refuses.code.join('\n'), spec)).toEqual([...spec.refuses.offenders])
        })

        test(`its source uses only what its platform allows (${platform ?? 'no platform'}, B9)`, () => {
          expect(platform).toBeDefined()
          const offences = own.flatMap((file) =>
            platformOffences(platform ?? 'isomorphic', files[file] ?? '', file.endsWith('x') ? 'tsx' : 'ts').map(
              ({ token, reason }) => `${relative('src', file)}: ${token} (${reason})`,
            ),
          )
          expect(offences).toEqual([])
        })

        describe(`the entry built for ${platform === undefined ? '?' : TARGETS[platform]}`, () => {
          let outdir = ''
          let bundle = ''

          beforeAll(async () => {
            if (start === undefined) throw new Error(`setup: no source for ${entry} (exports: ${exportPath})`)
            if (platform === undefined) throw new Error(`setup: no tc96.platform for ${entry}`)
            // Inside the package (gitignored), so the bundle resolves its external imports from node_modules.
            const parent = join(root, '.test-output')
            await mkdir(parent, { recursive: true })
            outdir = await mkdtemp(join(parent, 'entries-'))
            // A fixed JSX runtime (`react/jsx-runtime`, never `jsxDEV`), so `bundled` does not depend on NODE_ENV;
            // the packages have no build of their own. Without JSX in the source, the option changes nothing.
            const result = await Bun.build({
              entrypoints: [join(root, start)],
              outdir,
              target: TARGETS[platform],
              format: 'esm',
              packages: 'external',
              jsx: { development: false },
            })
            if (!result.success) throw new AggregateError(result.logs, 'setup: bun build failed')
            const [output] = result.outputs
            if (!output) throw new Error('setup: bun build wrote no output')
            bundle = output.path
          })

          afterAll(async () => {
            if (outdir) await rm(outdir, { recursive: true, force: true })
          })

          test(`exports exactly its public API, every value defined, and imports only [${spec.bundled.join(', ')}]`, async () => {
            const sourceModule: Record<string, unknown> = await import(join(root, start ?? ''))
            const built: Record<string, unknown> = await import(bundle)
            expect(Object.keys(built).sort()).toEqual([...spec.publicApi].sort())
            expect(Object.keys(built).sort()).toEqual(Object.keys(sourceModule).sort())
            expect(Object.entries(built).filter(([, value]) => value === undefined)).toEqual([])

            const bare = importsOf(await Bun.file(bundle).text())
              .map(({ specifier }) => specifier)
              .filter((specifier) => !specifier.startsWith('.'))
            expect([...new Set(bare)].sort()).toEqual([...spec.bundled].sort())
          })
        })
      })
    }
  })
}
