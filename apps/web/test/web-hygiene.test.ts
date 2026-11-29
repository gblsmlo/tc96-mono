import { describe, expect, test } from 'bun:test'
import { readdirSync, readFileSync } from 'node:fs'
import { extname, join } from 'node:path'

const web = join(import.meta.dir, '..')
const src = join(web, 'src')

// The text files of src/**: code, markup and styles (the assets are binary and hold no class). @tc96/ui is out of this
// test's scope: it guards the web's own source only.
const sourceFiles = readdirSync(src, { recursive: true, encoding: 'utf8' })
  .filter((file) => ['.astro', '.css', '.ts', '.tsx'].includes(extname(file)))
  .sort()

// The class names this file forbids, never written whole here: the build's automatic source detection scans
// apps/web/test too, so a literal in this file would itself put the class in the CSS.
const forbiddenClasses = [
  // `outline-style: none` hides the focus in forced-colors mode, where the ring (a box-shadow) is not drawn; the
  // hidden outline keeps a transparent outline that the system colors repaint (issue #75).
  ['outline', 'none'].join('-'),
  // The Tailwind v3 name of the linear gradient, kept by v4 only as an alias of `bg-linear-to-*`.
  ['bg', 'gradient', 'to', ''].join('-'),
]

describe('web hygiene', () => {
  test('no file of src/** uses a forbidden class', () => {
    expect(sourceFiles.length).toBeGreaterThan(0)
    const hits = sourceFiles.flatMap((file) => {
      const text = readFileSync(join(src, file), 'utf8')
      return forbiddenClasses.filter((name) => text.includes(name)).map((name) => `${file}: ${name}`)
    })
    expect(hits).toEqual([])
  })

  test('src/components/ holds only the components with more than one consumer', () => {
    // A component used by one feature lives in that feature (AuthMedia in features/auth/components).
    expect(readdirSync(join(src, 'components')).sort()).toEqual(['page.tsx'])
  })

  test('every auth page sends no Referer, so neither a reset token nor any query leaves the page', () => {
    const layout = readFileSync(join(src, 'layouts/auth-layout.astro'), 'utf8')
    expect(layout).toContain('<meta name="referrer" content="no-referrer" />')
    const authPages = sourceFiles.filter(
      (file) => file.startsWith('pages/') && file.endsWith('.astro') && !file.startsWith('pages/tasks/'),
    )
    const withoutLayout = authPages.filter(
      (file) =>
        !['pages/index.astro', 'pages/form-example.astro'].includes(file) &&
        !readFileSync(join(src, file), 'utf8').includes('AuthLayout'),
    )
    expect(withoutLayout).toEqual([])
  })

  test('the web does not declare better-auth', () => {
    const manifest = JSON.parse(readFileSync(join(web, 'package.json'), 'utf8')) as Record<string, unknown>
    const declared = ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies'].flatMap((field) =>
      Object.keys((manifest[field] as Record<string, string> | undefined) ?? {}),
    )
    expect(declared).not.toContain('better-auth')
  })
})
