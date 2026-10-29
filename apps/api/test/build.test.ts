import { afterAll, describe, expect, test } from 'bun:test'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { buildApi } from '../build'

describe('buildApi', () => {
  let outdir = ''

  afterAll(() => rm(outdir, { recursive: true, force: true }))

  test('keeps the src folder depth, so db/migrate.js still reaches drizzle/', async () => {
    outdir = await mkdtemp(join(tmpdir(), 'tc96-api-build-'))
    const outputs = await buildApi(outdir)
    expect(outputs.map((path) => path.slice(outdir.length)).sort()).toEqual(['/db/migrate.js', '/index.js'])
  })
})
