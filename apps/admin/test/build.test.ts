import { describe, expect, test } from 'bun:test'

const dir = `${import.meta.dir}/..`

// What only the server may hold: the env reading and the server handlers of the auth feature. The feature's barrel
// re-exports them, so they stay out of the browser bundle only because the Start compiler and tree-shaking drop them;
// this pins it.
const SERVER_ONLY = [
  'API_URL',
  'WEB_URL',
  'ADMIN_URL',
  'createEnv',
  'getRequestHeader',
  'proxyAuthRequest',
  'fetchSessionUser',
]

describe('build', () => {
  test(
    'writes the server entry that start and the Dockerfile run, and keeps the server env out of the browser',
    async () => {
      const build = Bun.spawn(['bun', 'run', 'build'], { cwd: dir, stdout: 'ignore', stderr: 'pipe' })
      expect(await build.exited, await new Response(build.stderr).text()).toBe(0)
      expect(await Bun.file(`${dir}/.output/server/index.mjs`).exists()).toBe(true)

      const leaks: string[] = []
      const assets = [...new Bun.Glob('**/*.{js,mjs,html}').scanSync({ cwd: `${dir}/.output/public` })]
      expect(assets.length).toBeGreaterThan(0)
      for (const file of assets) {
        const code = await Bun.file(`${dir}/.output/public/${file}`).text()
        for (const name of SERVER_ONLY) if (code.includes(name)) leaks.push(`${file}: ${name}`)
      }
      expect(leaks).toEqual([])
    },
    { timeout: 60_000 },
  )
})
