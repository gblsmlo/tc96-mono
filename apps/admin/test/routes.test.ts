import { describe, expect, test } from 'bun:test'

// Every page of the admin needs a session: a page route lives under routes/_authed/. Outside it there are only the
// document (__root.tsx), the private layout (_authed.tsx) and the server routes of routes/api/, which render nothing.
// A public page must be added to PUBLIC on purpose, with its reason.

const routes = `${import.meta.dir}/../src/routes`
const PUBLIC: Record<string, string> = {}

describe('routes', () => {
  test('every page route sits under _authed/', () => {
    const files = [...new Bun.Glob('**/*.{ts,tsx,js,jsx}').scanSync({ cwd: routes })]
    const outside = files.filter(
      (file) =>
        file !== '__root.tsx' &&
        file !== '_authed.tsx' &&
        !file.startsWith('_authed/') &&
        !file.startsWith('api/') &&
        !(file in PUBLIC),
    )
    expect(outside).toEqual([])
    // Not vacuous: the private pages are there.
    expect(files.filter((file) => file.startsWith('_authed/')).length).toBeGreaterThanOrEqual(3)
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
