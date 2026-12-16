import { describe, expect, test } from 'bun:test'
import { platformOffences } from '../src'

describe('platformOffences: the platform table of docs/architecture/overview.md section 4', () => {
  const tokens = (...args: Parameters<typeof platformOffences>) => platformOffences(...args).map(({ token }) => token)

  test('browser: no node:*, no Node built-in without the prefix, no bun, no Bun.*; DOM and React are fine', () => {
    const code = [
      `import { readFile } from 'node:fs/promises'`,
      `import { join } from 'path'`,
      `import { createHash } from 'crypto'`,
      `import { $ } from 'bun'`,
      `import { Database } from 'bun:sqlite'`,
      `import { useState } from 'react'`,
      `import { WebSocket } from 'ws'`,
      `const file = Bun.file('x')`,
      `export const go = () => window.location.assign(document.title)`,
    ].join('\n')
    expect(tokens('browser', code)).toEqual(['node:fs/promises', 'path', 'crypto', 'bun', 'bun:sqlite', 'Bun.file'])
  })

  test('server: no window, no document, no React; node:* and Bun are fine', () => {
    const code = [
      `import { readFile } from 'node:fs/promises'`,
      `import { useState } from 'react'`,
      `import { createRoot } from 'react-dom/client'`,
      `const env = Bun.env`,
      `export const here = () => window.location.href`,
      `export const title = () => globalThis.document.title`,
    ].join('\n')
    expect(tokens('server', code)).toEqual(['react', 'react-dom/client', 'window', 'document'])
  })

  test('isomorphic: neither the Node and Bun side nor the DOM side', () => {
    const code = [`import { join } from 'node:path'`, `const s = Bun.version`, `const w = window.innerWidth`].join('\n')
    expect(tokens('isomorphic', code)).toEqual(['node:path', 'Bun.version', 'window'])
  })

  // Decided in the wave 1 review: a core stays framework-free, so React is the browser's alone.
  test('isomorphic: no React either', () => {
    const code = [`import { useState } from 'react'`, `import type { Root } from 'react-dom/client'`].join('\n')
    expect(platformOffences('isomorphic', code)).toEqual([
      { token: 'react', reason: 'no React' },
      { token: 'react-dom/client', reason: 'no React' },
    ])
  })

  test('a comment, a type or a property named window or document is no use of the global', () => {
    const code = [
      `/** Answers the OpenAPI document and never touches window. */`,
      `// document.title is the browser's business`,
      `type Page = { document: string; window: number }`,
      `export const page = (input: { document: string }) => input.document`,
    ].join('\n')
    expect(tokens('server', code)).toEqual([])
  })

  test('each offence says what the platform forbids', () => {
    expect(platformOffences('browser', `import 'node:fs'`)).toEqual([
      { token: 'node:fs', reason: 'no node:* or Node built-ins' },
    ])
    expect(platformOffences('server', `document.body`)).toEqual([
      { token: 'document', reason: 'no window or document' },
    ])
  })
})
