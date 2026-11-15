import { describe, expect, test } from 'bun:test'

const dir = `${import.meta.dir}/..`

// What only the server may hold: the env and the server handlers of the auth feature. The feature's barrel re-exports
// them, so they stay out of the browser bundle only because the Start compiler and tree-shaking drop them; this pins
// it. The client is minified, so identifiers (`createEnv`, `getRequestHeader`) would never match: the canaries are
// strings that survive minification, the env keys and the messages of the server code.
const SERVER_ONLY = [
  'API_URL',
  'WEB_URL',
  'ADMIN_URL',
  'Invalid environment',
  'proxyAuthRequest:',
  'fetchSessionUser:',
  'Bad Gateway',
  'Gateway Timeout',
  'Method Not Allowed',
]

const textOf = async (root: string, pattern: string) => {
  const files = [...new Bun.Glob(pattern).scanSync({ cwd: root })]
  return Promise.all(files.map(async (file) => ({ file, code: await Bun.file(`${root}/${file}`).text() })))
}

describe('build', () => {
  test(
    'writes the server entry that start and the Dockerfile run, and keeps the server env out of the browser',
    async () => {
      // The production build, as the Dockerfile runs it: `bun test` sets NODE_ENV=test, which Vite would inherit and
      // answer with a development bundle (jsx-dev-runtime, unminified).
      const build = Bun.spawn(['bun', 'run', 'build'], {
        cwd: dir,
        env: { ...process.env, NODE_ENV: 'production' },
        stdout: 'ignore',
        stderr: 'pipe',
      })
      expect(await build.exited, await new Response(build.stderr).text()).toBe(0)
      expect(await Bun.file(`${dir}/.output/server/index.mjs`).exists()).toBe(true)

      const client = await textOf(`${dir}/.output/public`, '**/*.{js,mjs,html}')
      expect(client.length).toBeGreaterThan(0)
      expect(client.filter(({ code }) => code.includes('jsxDEV')).map(({ file }) => file)).toEqual([])
      const leaks = client.flatMap(({ file, code }) =>
        SERVER_ONLY.filter((canary) => code.includes(canary)).map((canary) => `${file}: ${canary}`),
      )
      expect(leaks).toEqual([])

      // Not vacuous: every canary is in the server output, so a leak of any of them would be seen.
      const server = (await textOf(`${dir}/.output/server`, '**/*.{js,mjs}')).map(({ code }) => code).join('\n')
      expect(SERVER_ONLY.filter((canary) => !server.includes(canary))).toEqual([])
    },
    { timeout: 60_000 },
  )
})
