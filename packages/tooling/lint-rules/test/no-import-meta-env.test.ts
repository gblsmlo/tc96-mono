import { describe, expect, test } from 'bun:test'
import { mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const plugin = join(import.meta.dir, '../src/index.js')
const oxlint = join(import.meta.dir, '../../../../node_modules/.bin/oxlint')

const lint = async (source: string) => {
  const dir = await mkdtemp(join(tmpdir(), 'lint-rules-'))
  const config = join(dir, 'oxlintrc.json')
  await writeFile(
    config,
    JSON.stringify({
      jsPlugins: [{ name: 'tc96', specifier: plugin }],
      rules: { 'tc96/no-import-meta-env': 'error' },
    }),
  )
  await writeFile(join(dir, 'probe.ts'), source)
  const run = Bun.spawnSync([oxlint, '-c', config, join(dir, 'probe.ts')])
  return run.stdout.toString() + run.stderr.toString()
}

describe('tc96/no-import-meta-env', () => {
  test('reports a read of import.meta.env', async () => {
    expect(await lint('export const url = import.meta.env.PUBLIC_API_URL\n')).toContain('tc96(no-import-meta-env)')
  })

  test('reports passing the whole object', async () => {
    expect(await lint('export const env = import.meta.env\n')).toContain('tc96(no-import-meta-env)')
  })

  test('leaves the rest of import.meta alone', async () => {
    expect(await lint('export const dir = import.meta.dirname\n')).not.toContain('no-import-meta-env')
  })
})
