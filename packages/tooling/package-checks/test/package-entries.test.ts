import { describe, expect, test } from 'bun:test'
import { entryOffenders, filesOfEntry, isSourceExport, platformOffences, sourceOfExport, TARGETS } from '../src'

// No package has a build any more (TPL-01): the source of an entry is the path its `exports` value points at, and the
// bundle target follows the entry's platform, never a `scripts.build`.
describe('the source of an entry comes from exports', () => {
  test('an exports value under ./src/ is TypeScript source; a dist/ path, a .js file or nothing is not', () => {
    expect(['./src/index.ts', './src/env/index.ts', './src/sign-in-form.tsx'].map(isSourceExport)).toEqual([
      true,
      true,
      true,
    ])
    expect(['./dist/index.js', './src/index.js', 'src/index.ts', undefined].map(isSourceExport)).toEqual([
      false,
      false,
      false,
      false,
    ])
  })

  test('the source path drops the leading ./', () => {
    expect(sourceOfExport('./src/server.ts')).toBe('src/server.ts')
    expect(sourceOfExport(undefined)).toBeUndefined()
  })

  test('the bundle target of each platform', () => {
    expect(TARGETS).toEqual({ isomorphic: 'browser', browser: 'browser', server: 'node' })
  })
})

describe('entryOffenders', () => {
  test('values, type-only allowances, subpath patterns and the relative rule', () => {
    const code = [
      `import { z } from 'zod'`,
      `import type { Session } from 'better-auth/types'`,
      `import { betterAuth } from 'better-auth/minimal'`,
      `import type { Db } from 'drizzle-orm'`,
      `import { eq } from 'drizzle-orm'`,
      `import { local } from './local'`,
      `import { up } from '../up'`,
      `export * from './../sibling'`,
    ].join('\n')
    expect(entryOffenders(code, { values: ['zod'], types: ['better-auth/*', 'drizzle-orm'] })).toEqual([
      'better-auth/minimal',
      'drizzle-orm',
      '../up',
      './../sibling',
    ])
  })

  test('a name without /* allows that package alone, not its subpaths', () => {
    expect(entryOffenders(`import { pgTable } from 'drizzle-orm/pg-core'`, { values: ['drizzle-orm'] })).toEqual([
      'drizzle-orm/pg-core',
    ])
  })
})

// A package with two entries side by side in src/ (actions: `.` and `./server`) and one with an entry per folder
// (schemas: `./tables`). Entry `.` is what src/index.ts reaches, never its sibling entry's files.
describe('filesOfEntry', () => {
  const files: Record<string, string> = {
    'src/index.ts': [`export * from './client'`, `export * from './login-url'`].join('\n'),
    'src/client.ts': [`import { readFileSync } from 'node:fs'`, `export const client = readFileSync`].join('\n'),
    'src/login-url.ts': `export const loginUrl = (web: string) => new URL('/sign-in', web).href`,
    'src/server.ts': [`export * from './proxy'`, `export * from './login-url'`].join('\n'),
    'src/proxy.ts': [`import { createServer } from 'node:http'`, `export const proxy = createServer`].join('\n'),
    'src/tables/index.ts': `export * from './columns'`,
    'src/tables/columns.ts': `export const columns = {}`,
    'src/tables/unreferenced.ts': `export const extra = 1`,
  }
  const offencesOf = (source: string, platform: 'browser' | 'server') =>
    filesOfEntry(files, source).flatMap((file) =>
      platformOffences(platform, files[file] ?? '').map(({ token }) => `${file}: ${token}`),
    )

  test('entry "." is what src/index.ts reaches: never the sibling src/server.ts nor what only it reaches', () => {
    expect(filesOfEntry(files, 'src/index.ts')).toEqual(['src/client.ts', 'src/index.ts', 'src/login-url.ts'])
    expect(filesOfEntry(files, 'src/server.ts')).toEqual(['src/login-url.ts', 'src/proxy.ts', 'src/server.ts'])
  })

  test('a node:* import reachable from "." is still reported for the browser, the server entry\'s one is not', () => {
    expect(offencesOf('src/index.ts', 'browser')).toEqual(['src/client.ts: node:fs'])
    expect(offencesOf('src/server.ts', 'server')).toEqual([])
  })

  test('a folder entry is its whole folder, an unreferenced file included', () => {
    expect(filesOfEntry(files, 'src/tables/index.ts')).toEqual([
      'src/tables/columns.ts',
      'src/tables/index.ts',
      'src/tables/unreferenced.ts',
    ])
  })
})
