import { afterAll, describe, expect, test } from 'bun:test'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const dir = `${import.meta.dir}/..`

describe('build', () => {
  let outdir = ''

  afterAll(() => rm(outdir, { recursive: true, force: true }))

  test(
    'writes the single entry that start and the Dockerfile run',
    async () => {
      outdir = await mkdtemp(join(tmpdir(), 'tc96-api-build-'))
      // The build script, with the output moved out of the developer's dist/ (the last --outdir wins).
      const build = Bun.spawn(['bun', 'run', 'build', '--outdir', outdir], {
        cwd: dir,
        stdout: 'ignore',
        stderr: 'pipe',
      })
      expect(await build.exited, await new Response(build.stderr).text()).toBe(0)
      expect(await Bun.file(join(outdir, 'index.js')).exists()).toBe(true)
    },
    { timeout: 30_000 },
  )
})
