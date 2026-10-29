import { describe, expect, test } from 'bun:test'

const dir = `${import.meta.dir}/..`

describe('build', () => {
  test(
    'writes the server entry that start and the Dockerfile run',
    async () => {
      const build = Bun.spawn(['bun', 'run', 'build'], { cwd: dir, stdout: 'ignore', stderr: 'pipe' })
      expect(await build.exited, await new Response(build.stderr).text()).toBe(0)
      expect(await Bun.file(`${dir}/.output/server/index.mjs`).exists()).toBe(true)
    },
    { timeout: 60_000 },
  )
})
