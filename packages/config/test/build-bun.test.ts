import { afterAll, describe, expect, test } from 'bun:test'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { buildBunApp } from '../build/bun'

const dir = `${import.meta.dir}/fixture`

describe('buildBunApp', () => {
  let outdir = ''

  afterAll(() => rm(outdir, { recursive: true, force: true }))

  test('keeps the src folder depth in the output', async () => {
    outdir = await mkdtemp(join(tmpdir(), 'tc96-build-bun-'))
    const outputs = await buildBunApp({ dir, entrypoints: ['src/index.ts', 'src/nested/job.ts'], outdir })
    expect(outputs.map((path) => path.slice(outdir.length)).sort()).toEqual(['/index.js', '/nested/job.js'])
  })

  test('throws when an entrypoint does not build', async () => {
    const error = await buildBunApp({ dir, entrypoints: ['src/missing.ts'], outdir }).catch((error: unknown) => error)
    expect(error).toBeInstanceOf(AggregateError)
    expect((error as AggregateError).message).toBe('Bundle failed')
  })
})
