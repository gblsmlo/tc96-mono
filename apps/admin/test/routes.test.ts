import { describe, expect, test } from 'bun:test'

// Every page of the admin needs a session: a page route lives under routes/_authed/, whose route.tsx is the private
// layout. Outside it there are only the document (__root.tsx) and the server routes of routes/api/, which render
// nothing. A public page must be added to PUBLIC on purpose, with its reason.

const routes = `${import.meta.dir}/../src/routes`
const PUBLIC: Record<string, string> = {}

describe('routes', () => {
  test('every page route sits under _authed/', () => {
    const files = [...new Bun.Glob('**/*.{ts,tsx,js,jsx}').scanSync({ cwd: routes })]
    const outside = files.filter(
      (file) => file !== '__root.tsx' && !file.startsWith('_authed/') && !file.startsWith('api/') && !(file in PUBLIC),
    )
    expect(outside).toEqual([])
    // Not vacuous: the private pages are there.
    expect(files.filter((file) => file.startsWith('_authed/')).length).toBeGreaterThanOrEqual(3)
  })

  test('every level is a folder: the private layout is _authed/route.tsx, and no file name nests with a dot', () => {
    const files = [...new Bun.Glob('**/*.{ts,tsx,js,jsx}').scanSync({ cwd: routes })]
    const withoutExtension = (file: string) => file.replace(/\.[jt]sx?$/, '')
    const folders = new Set(
      files.flatMap((file) =>
        file
          .split('/')
          .slice(0, -1)
          .map((_, i, parts) => parts.slice(0, i + 1).join('/')),
      ),
    )
    expect(files).toContain('_authed/route.tsx')
    // The router reads the flat form too (`tasks.index.tsx`, or `_authed.tsx` beside `_authed/`), so only this test
    // keeps one convention.
    const dotted = files.filter(
      (file) => file !== '__root.tsx' && withoutExtension(file).split('/').at(-1)!.includes('.'),
    )
    const flatLayouts = files.filter((file) => folders.has(withoutExtension(file)))
    expect({ dotted, flatLayouts }).toEqual({ dotted: [], flatLayouts: [] })
  })

  test('routes/api/ holds server routes only, never a page component', async () => {
    for (const file of new Bun.Glob('api/**/*.{ts,tsx,js,jsx}').scanSync({ cwd: routes })) {
      const code = await Bun.file(`${routes}/${file}`).text()
      expect({ file, server: code.includes('server:'), component: code.includes('component') }).toEqual({
        file,
        server: true,
        component: false,
      })
    }
  })
})
