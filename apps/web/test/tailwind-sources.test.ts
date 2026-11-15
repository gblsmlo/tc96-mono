import { describe, expect, test } from 'bun:test'
import { compile } from '@tailwindcss/node'
import { Scanner } from '@tailwindcss/oxide'
import { readdirSync, readFileSync, realpathSync, statSync } from 'node:fs'
import { dirname, extname, join, resolve } from 'node:path'

const web = realpathSync(join(import.meta.dir, '..'))
const entry = join(web, 'src/styles/globals.css')
const stylesheet = readFileSync(entry, 'utf8')

// Where `@tc96/auth-forms` really lives, read from the package the web resolves, not from a path typed here: a moved
// folder changes it, and the `@source` of the stylesheet must follow.
const authForms = dirname(realpathSync(Bun.resolveSync('@tc96/auth-forms', web)))
const authFormFiles = readdirSync(authForms, { recursive: true, encoding: 'utf8' })
  .filter((file) => /\.tsx?$/.test(file))
  .map((file) => join(authForms, file))
  .sort()

// The layout of the auth forms: a flex column with a gap on the form, a grid around the submit. Never written whole in
// this file, not even in a comment: the build's automatic source detection scans apps/web/test too, so a literal here
// would itself put the class in the CSS.
const layoutClasses = [['gap', '5'], ['flex', 'col'], ['grid']].map((parts) => parts.join('-'))

// Each `@source` line of a stylesheet (`@source not` left out) with the folder it names, resolved from the entry: CRLF,
// a trailing slash or a trailing glob (`/*`, `/**/*.tsx`) do not change the folder.
const sourceLines = (css: string) =>
  css.split(/\r?\n/).flatMap((line) => {
    const path = /^\s*@source\s+(["'])(.+?)\1\s*;?\s*$/.exec(line)?.[2]
    if (path === undefined) return []
    const segments = path.split('/')
    while (segments.length > 1 && /[*{}[\]]/.test(segments.at(-1) ?? '')) segments.pop()
    return [{ line, folder: resolve(dirname(entry), segments.join('/')) }]
  })

const declaredSources = (css: string) => sourceLines(css).map(({ folder }) => folder)

// The web's entry stylesheet through the Tailwind compiler, with the sources @tailwindcss/vite scans for it: the
// automatic detection from the project root (the web), plus every `@source` it reaches (its own and @tc96/ui's).
const compileEntry = async (css = stylesheet) => {
  const compiler = await compile(css, { base: dirname(entry), onDependency: () => {} })
  // Mirrors the source detection of @tailwindcss/vite 4.3.3; recheck it on a Tailwind bump.
  const root = compiler.root
  const detected = root === 'none' ? [] : root === null ? [{ base: web, pattern: '**/*' }] : [root]
  const scanner = new Scanner({
    sources: [...detected.map((source) => ({ ...source, negated: false })), ...compiler.sources],
  })
  return { compiler, scanner }
}

const containsClass = (css: string, name: string) => css.includes(`.${name} {`)

describe('the Tailwind sources of the web', () => {
  test('the entry stylesheet declares an @source that resolves to the source folder of @tc96/auth-forms', () => {
    expect(authForms.endsWith('/packages/auth/forms/src')).toBe(true)
    expect(statSync(authForms).isDirectory()).toBe(true)
    expect(declaredSources(stylesheet)).toContain(authForms)
  })

  test('the build scans every source file of the auth forms', async () => {
    const { scanner } = await compileEntry()
    scanner.scan()
    expect(authFormFiles.length).toBeGreaterThan(0)
    expect(scanner.files.filter((file) => file.startsWith(`${authForms}/`)).sort()).toEqual(authFormFiles)
  })

  test("the auth forms lie outside the web's base, so no auth-forms file reaches the scanner without the @source", async () => {
    // The line is found by the folder it names, not by its text, so a change in its formatting does not break the test.
    const registering = sourceLines(stylesheet).filter(({ folder }) => folder === authForms)
    expect(registering.length).toBe(1)
    const without = stylesheet
      .split(/\r?\n/)
      .filter((line) => !registering.some((source) => source.line === line))
      .join('\n')
    const { scanner } = await compileEntry(without)
    scanner.scan()
    expect(scanner.files.filter((file) => file.startsWith(`${authForms}/`))).toEqual([])
  })

  test('the CSS of the web holds the layout classes of the auth forms', async () => {
    const { compiler, scanner } = await compileEntry()
    const css = compiler.build(scanner.scan())
    expect(layoutClasses.filter((name) => !containsClass(css, name))).toEqual([])
  })

  test('the auth forms alone bring those classes, whatever the rest of the web or @tc96/ui uses', async () => {
    // Only the files of the auth forms the stylesheet registers are scanned: every other use of these classes (the
    // form example, the chat states of @tc96/ui) stays out of the candidates, as if it had been replaced.
    const { compiler, scanner } = await compileEntry()
    scanner.scan()
    const registered = scanner.files.filter((file) => file.startsWith(`${authForms}/`))
    expect(registered.length).toBeGreaterThan(0)
    const candidates = new Scanner({}).scanFiles(
      registered.map((file) => ({ content: readFileSync(file, 'utf8'), extension: extname(file).slice(1) })),
    )
    const css = compiler.build(candidates)
    expect(layoutClasses.filter((name) => !containsClass(css, name))).toEqual([])
  })
})
