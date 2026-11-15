import { describe, expect, test } from 'bun:test'
import { readdirSync, readFileSync } from 'node:fs'
import { extname, join } from 'node:path'

const web = join(import.meta.dir, '..')
const src = join(web, 'src')

// The text files of src/**: code, markup and styles (the assets are binary and hold no class). @tc96/ui and
// packages/auth/forms are out of this test's scope: it guards the web's own source only.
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

// What replaces the first one in TextLink: the outline is hidden only on keyboard focus, so forced colors repaint it
// there and nowhere else (at rest the link has no outline). Built from parts like the names above.
const focusOutline = ['focus-visible', ['outline', 'hidden'].join('-')].join(':')

describe('web hygiene', () => {
  test('no file of src/** uses a forbidden class', () => {
    expect(sourceFiles.length).toBeGreaterThan(0)
    const hits = sourceFiles.flatMap((file) => {
      const text = readFileSync(join(src, file), 'utf8')
      return forbiddenClasses.filter((name) => text.includes(name)).map((name) => `${file}: ${name}`)
    })
    expect(hits).toEqual([])
  })

  test('TextLink hides its outline only on keyboard focus', () => {
    const textLink = readFileSync(join(src, 'features/auth/components/text-link.tsx'), 'utf8')
    expect(textLink).toContain(focusOutline)
  })

  test('src/components/ holds only the components with more than one consumer, and the injected PasswordField', () => {
    // A component used by one feature lives in that feature (TextLink in features/auth/components).
    expect(readdirSync(join(src, 'components')).sort()).toEqual(['page.tsx', 'password-field.tsx'])
  })

  test('the web does not declare better-auth: @tc96/auth-hooks brings the client', () => {
    const manifest = JSON.parse(readFileSync(join(web, 'package.json'), 'utf8')) as Record<string, unknown>
    const declared = ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies'].flatMap((field) =>
      Object.keys((manifest[field] as Record<string, string> | undefined) ?? {}),
    )
    expect(declared).not.toContain('better-auth')
  })
})
