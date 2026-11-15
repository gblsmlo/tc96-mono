import { describe, expect, test } from 'bun:test'
import { readdirSync, readFileSync } from 'node:fs'
import { extname, join } from 'node:path'

const src = join(import.meta.dir, '..', 'src')

// Every file of src/** that can hold code the build reaches: scripts in any module flavour, `.astro` (frontmatter and
// expressions) and `.mdx`.
const CODE = ['.astro', '.cjs', '.cts', '.js', '.jsx', '.mdx', '.mjs', '.mts', '.ts', '.tsx']
const sourceFiles = readdirSync(src, { recursive: true, encoding: 'utf8' })
  .filter((file) => CODE.includes(extname(file)))
  .sort()

// The flags of Astro and Vite that carry no configuration a deploy sets: the only `import.meta.env` reads allowed
// outside src/env.ts.
const ALLOWED = ['MODE', 'DEV', 'PROD', 'SSR', 'BASE_URL', 'SITE']

// `import.meta.env` (or `import.meta['env']`), with any whitespace or line break between its parts and `?.` in place of
// a dot. Built from parts, so this file does not spell the pattern it looks for.
const dot = String.raw`\s*\??\.\s*`
const metaEnv = new RegExp(String.raw`\bimport${dot}meta(?:${dot}env\b|\s*\[)`, 'g')
const allowedRead = new RegExp(String.raw`^${dot}(?:${ALLOWED.join('|')})\b`)

/** Each use of `import.meta.env` in `text` that is not a read of an allowed flag, as the text that starts it. */
const envUses = (text: string): string[] =>
  [...text.matchAll(metaEnv)].flatMap((match) => {
    const rest = text.slice((match.index ?? 0) + match[0].length)
    return match[0].endsWith('[') || !allowedRead.test(rest) ? [text.slice(match.index, (match.index ?? 0) + 40)] : []
  })

const meta = ['import', 'meta', 'env'].join('.')

describe('the env boundary of the web', () => {
  test('flags any use of import.meta.env but the allowed flags, however it is written', () => {
    const flagged = [
      `createAuthClient({ baseURL: ${meta}.PUBLIC_API_URL })`,
      `redirectTo(${meta}['PUBLIC_ADMIN_URL'])`,
      `const { PUBLIC_API_URL } = ${meta}`,
      `const all = ${meta}\nall.PUBLIC_API_URL`,
      `${meta}?.PUBLIC_API_URL`,
      `import\n  .meta\n  .env.PUBLIC_API_URL`,
      `import.meta?.env?.PUBLIC_X`,
      `import.meta['env'].PUBLIC_X`,
      `${meta}.SECRET_KEY`,
      `${meta}.MODE_X`,
    ]
    for (const code of flagged) expect({ code, flagged: envUses(code).length }).toEqual({ code, flagged: 1 })

    const allowed = [
      `if (${meta}.DEV) console.log('dev')`,
      `${meta}.PROD && ${meta}.SSR`,
      `${meta}?.MODE`,
      `new URL(${meta}.BASE_URL, ${meta}.SITE)`,
      'createAuthClient({ baseURL: env.PUBLIC_API_URL })',
      'const url = import.meta.url',
    ]
    for (const code of allowed) expect({ code, flagged: envUses(code) }).toEqual({ code, flagged: [] })
  })

  test('src/env.ts is the only file of src/** that uses import.meta.env beyond the allowed flags', () => {
    expect(sourceFiles).toContain('env.ts')
    const users = sourceFiles.filter((file) => envUses(readFileSync(join(src, file), 'utf8')).length > 0)
    expect(users).toEqual(['env.ts'])
  })

  test('src/env.ts reads both variables of authClientEnv', () => {
    const text = readFileSync(join(src, 'env.ts'), 'utf8')
    for (const key of ['PUBLIC_API_URL', 'PUBLIC_ADMIN_URL']) expect(text).toContain(`${meta}.${key}`)
  })
})
