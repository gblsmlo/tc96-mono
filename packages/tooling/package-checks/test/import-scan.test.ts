import { describe, expect, test } from 'bun:test'
import { codeImportsOf, importsOf, isNodeBuiltin, packageOf, stringRangesOf } from '../src'

describe('importsOf reads every way a module is loaded', () => {
  test('static imports and re-exports, with type-only ones marked', () => {
    const code = [
      `import { a } from 'value'`,
      `import type { B } from 'types-only'`,
      `export * from 'barrel'`,
      `export type { C } from 'type-barrel'`,
      `import 'side-effect'`,
    ].join('\n')
    expect(importsOf(code)).toEqual([
      { specifier: 'value', typeOnly: false },
      { specifier: 'types-only', typeOnly: true },
      { specifier: 'barrel', typeOnly: false },
      { specifier: 'type-barrel', typeOnly: true },
      { specifier: 'side-effect', typeOnly: false },
    ])
  })

  test('a dynamic import, also with comments before the specifier', () => {
    const code = [
      `const a = () => import('plain')`,
      `const b = () => import(/* webpackChunkName: "x" */ 'block-comment')`,
      `const c = () => import(`,
      `  // a line comment`,
      `  'line-comment'`,
      `)`,
    ].join('\n')
    expect(importsOf(code)).toEqual([
      { specifier: 'plain', typeOnly: false },
      { specifier: 'block-comment', typeOnly: false },
      { specifier: 'line-comment', typeOnly: false },
    ])
  })

  test('require, with or without comments, and import x = require', () => {
    const code = [
      `const fs = require('node:fs')`,
      `const lazy = require(/* lazy */ 'lazy-dep')`,
      `import legacy = require('legacy-dep')`,
      `import type Shape = require('shape-types')`,
    ].join('\n')
    expect(importsOf(code)).toEqual([
      { specifier: 'legacy-dep', typeOnly: false },
      { specifier: 'shape-types', typeOnly: true },
      { specifier: 'node:fs', typeOnly: false },
      { specifier: 'lazy-dep', typeOnly: false },
    ])
  })

  test('a name that only ends in require or import is no load', () => {
    expect(importsOf(`const x = myrequire('a'); const y = reimport('b')`)).toEqual([])
  })
})

describe('packageOf and isNodeBuiltin', () => {
  test('the package of a specifier drops its subpath', () => {
    expect(packageOf('@scope/name/sub/path')).toBe('@scope/name')
    expect(packageOf('name/sub')).toBe('name')
  })

  test('node:* and the unprefixed built-ins count, the npm names Bun polyfills do not', () => {
    expect(['node:fs', 'fs', 'fs/promises', 'path/posix', 'ws', 'undici', 'react'].filter(isNodeBuiltin)).toEqual([
      'node:fs',
      'fs',
      'fs/promises',
      'path/posix',
    ])
  })
})

describe('codeImportsOf reads the imports that are code, not text', () => {
  test('a quoted import, in a string or a template (a nested one too), is not counted; a real one is', () => {
    const code = [
      `import type { A } from 'real-type'`,
      `import { B } from 'real-value'`,
      "const fixture = `import { C } from 'quoted-template'`",
      `const line = "import { D } from 'quoted-string'"`,
      "const nested = `x ${`import { E } from 'quoted-nested'`} y`",
      `// import { F } from 'commented'`,
      `const lazy = () => import('real-lazy')`,
    ].join('\n')
    expect(codeImportsOf(code)).toEqual([
      { specifier: 'real-type', typeOnly: true },
      { specifier: 'real-value', typeOnly: false },
      { specifier: 'commented', typeOnly: false },
      { specifier: 'real-lazy', typeOnly: false },
    ])
    expect(importsOf(code).map(({ specifier }) => specifier)).toContain('quoted-template')
  })

  test('the string ranges skip comments and resume code inside ${…}', () => {
    expect(stringRangesOf(`// 'not a string'\nconst a = 'x' + \`t\${'y'}u\``)).toEqual([
      [28, 31], // 'x'
      [34, 36], // `t, up to ${
      [38, 41], // 'y', a string of the code inside ${…}
      [41, 44], // }u`, the template again
    ])
  })
})
