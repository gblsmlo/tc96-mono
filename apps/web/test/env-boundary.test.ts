import { describe, expect, test } from 'bun:test'
import { readdirSync, readFileSync } from 'node:fs'
import { extname, join } from 'node:path'

const src = join(import.meta.dir, '..', 'src')

// The code and markup of src/** (`.astro` included: its frontmatter and its expressions reach the build too).
const sourceFiles = readdirSync(src, { recursive: true, encoding: 'utf8' })
  .filter((file) => ['.astro', '.ts', '.tsx'].includes(extname(file)))
  .sort()

// A read of a browser variable straight from `import.meta.env`: by name (`.PUBLIC_…`) or by index (`[…]`). Built from
// parts, so this file does not spell the pattern it looks for.
const rawRead = new RegExp(['import', 'meta', 'env'].join('\\.') + String.raw`\s*(\.\s*PUBLIC_|\[)`)

describe('the env boundary of the web', () => {
  test('the pattern catches a raw read, by name or by index, and leaves env.PUBLIC_* alone', () => {
    const meta = ['import', 'meta', 'env'].join('.')
    expect(rawRead.test(`createAuthClient({ baseURL: ${meta}.PUBLIC_API_URL })`)).toBe(true)
    expect(rawRead.test(`redirectTo(${meta}['PUBLIC_ADMIN_URL'])`)).toBe(true)
    expect(rawRead.test('createAuthClient({ baseURL: env.PUBLIC_API_URL })')).toBe(false)
  })

  test('src/env.ts is the only file of src/** that reads import.meta.env.PUBLIC_*', () => {
    expect(sourceFiles).toContain('env.ts')
    const readers = sourceFiles.filter((file) => rawRead.test(readFileSync(join(src, file), 'utf8')))
    expect(readers).toEqual(['env.ts'])
  })

  test('src/env.ts reads both variables of authClientEnv', () => {
    const text = readFileSync(join(src, 'env.ts'), 'utf8')
    for (const key of ['PUBLIC_API_URL', 'PUBLIC_ADMIN_URL']) expect(text).toContain(`.${key}`)
  })
})
