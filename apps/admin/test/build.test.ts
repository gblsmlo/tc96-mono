import { describe, expect, test } from 'bun:test'
import { Glob } from 'bun'

const dir = `${import.meta.dir}/..`

// Markers of the Drizzle table code: the users table reaches the browser only if a client module
// imports `@tc96/users/contract` (built on the table) instead of `@tc96/users/contract/query`.
const TABLE_MARKERS = ['generatedAlwaysAsIdentity', 'drizzle:Name', 'PgTable']

// What stays on the server (ADR-0005 §5): the api client and the server env, by name, and the values a build was given.
const SERVER_ONLY_VALUES = {
  API_URL: 'http://api-leak-marker.test:3999',
  AUTH_PROXY_SECRET: 'proxy-secret-leak-marker-0123456789abcdef',
}
const SERVER_ONLY_MARKERS = ['createApiClient', 'API_URL', 'AUTH_PROXY_SECRET', ...Object.values(SERVER_ONLY_VALUES)]

describe('build', () => {
  test(
    'writes the server entry that start and the Dockerfile run',
    async () => {
      const build = Bun.spawn(['bun', 'run', 'build'], {
        cwd: dir,
        env: { ...process.env, ...SERVER_ONLY_VALUES },
        stdout: 'ignore',
        stderr: 'pipe',
      })
      expect(await build.exited, await new Response(build.stderr).text()).toBe(0)
      expect(await Bun.file(`${dir}/.output/server/index.mjs`).exists()).toBe(true)

      // Scanned from inside `.output`: Glob skips a hidden directory in the pattern.
      const files = await Array.fromAsync(new Glob('**/*.js').scan(`${dir}/.output/public`))
      expect(files.length).toBeGreaterThan(0)
      const leaks: string[] = []
      const serverLeaks: string[] = []
      for (const file of files) {
        const source = await Bun.file(`${dir}/.output/public/${file}`).text()
        for (const marker of TABLE_MARKERS) if (source.includes(marker)) leaks.push(`${file}: ${marker}`)
        for (const marker of SERVER_ONLY_MARKERS) if (source.includes(marker)) serverLeaks.push(`${file}: ${marker}`)
      }
      expect(leaks, 'the browser bundle carries the database table').toEqual([])
      expect(serverLeaks, 'the browser bundle carries a server-only name or value (I79)').toEqual([])
    },
    { timeout: 60_000 },
  )
})
