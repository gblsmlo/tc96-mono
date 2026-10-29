import { describe, expect, test } from 'bun:test'
import { Glob } from 'bun'

const dir = `${import.meta.dir}/..`

// Markers of the Drizzle table code: the users table reaches the browser only if a client module
// imports `@tc96/users/contract` (built on the table) instead of `@tc96/users/contract/query`.
const TABLE_MARKERS = ['generatedAlwaysAsIdentity', 'drizzle:Name', 'PgTable']

describe('build', () => {
  test(
    'writes the server entry that start and the Dockerfile run',
    async () => {
      const build = Bun.spawn(['bun', 'run', 'build'], { cwd: dir, stdout: 'ignore', stderr: 'pipe' })
      expect(await build.exited, await new Response(build.stderr).text()).toBe(0)
      expect(await Bun.file(`${dir}/.output/server/index.mjs`).exists()).toBe(true)

      // Scanned from inside `.output`: Glob skips a hidden directory in the pattern.
      const files = await Array.fromAsync(new Glob('**/*.js').scan(`${dir}/.output/public`))
      expect(files.length).toBeGreaterThan(0)
      const leaks: string[] = []
      for (const file of files) {
        const source = await Bun.file(`${dir}/.output/public/${file}`).text()
        for (const marker of TABLE_MARKERS) if (source.includes(marker)) leaks.push(`${file}: ${marker}`)
      }
      expect(leaks, 'the browser bundle carries the database table').toEqual([])
    },
    { timeout: 60_000 },
  )
})
