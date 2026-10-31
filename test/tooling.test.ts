import { describe, expect, test } from 'bun:test'
import { Glob } from 'bun'
import { join } from 'node:path'

// Static checks of the test tooling (ADR-0008): where the DOM lives, and what `bun run test` and `check` run.

const root = join(import.meta.dir, '..')
const read = (path: string) => Bun.file(join(root, path)).text()
const preloads = (toml: string) => toml.match(/^\s*preload\s*=/m) !== null

describe('DOM scope', () => {
  test('the root bunfig.toml preloads nothing', async () => {
    expect(preloads(await read('bunfig.toml'))).toBe(false)
  })

  test('only apps/*/bunfig.toml preloads a DOM', async () => {
    const withPreload: string[] = []
    for await (const path of new Glob('{packages,apps}/**/bunfig.toml').scan({ cwd: root })) {
      if (!path.includes('node_modules') && preloads(await read(path))) withPreload.push(path)
    }
    expect(withPreload.every((path) => /^apps\/[^/]+\/bunfig\.toml$/.test(path))).toBe(true)
    expect(withPreload).toContain('apps/admin/bunfig.toml')
  })
})

describe('root scripts', () => {
  test('`test` reaches the root tests and every workspace; `check` runs no e2e', async () => {
    const { scripts } = JSON.parse(await read('package.json')) as { scripts: Record<string, string> }
    expect(scripts.test).toContain('bun test ./test')
    expect(scripts.test).toContain("--filter '*' test")
    expect(scripts.check).not.toContain('test:e2e')
    expect(scripts.test).not.toContain('test:e2e')
  })
})
