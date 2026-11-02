import { describe, expect, test } from 'bun:test'
import { Glob } from 'bun'
import { join } from 'node:path'

// Static checks of the test tooling (ADR-0008): where the DOM lives, and what `bun run test` and `check` run.

const root = join(import.meta.dir, '..')
const read = (path: string) => Bun.file(join(root, path)).text()
const importsPlaywright = /(?:from|import|require)\s*\(?\s*['"]@playwright\/test['"]/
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
  test('I55: `test` reaches the root tests and every workspace; `check` runs no e2e', async () => {
    const { scripts } = JSON.parse(await read('package.json')) as { scripts: Record<string, string> }
    expect(scripts['test:e2e']).toBeDefined()
    expect(scripts.test).toContain('bun test ./test')
    expect(scripts.test).toContain("--filter '*' test")
    expect(scripts.check).not.toContain('test:e2e')
    expect(scripts.test).not.toContain('test:e2e')
  })
})

describe('E2E scope', () => {
  // What could go wrong: a Playwright file named like a bun test, so `bun run test` boots a browser (breaks AC-51).
  test('I54: no file `bun test` would discover imports @playwright/test', async () => {
    // Bun's discovery: `*.test.*`, `*_test.*`, `*.spec.*`, `*_spec.*` in a js/ts extension.
    const discovered = new Glob(
      '{apps,packages,test,e2e}/**/*{.test,_test,.spec,_spec}.{js,jsx,ts,tsx,mjs,cjs,mts,cts}',
    )
    const offenders: string[] = []
    let seen = 0
    for await (const path of discovered.scan({ cwd: root })) {
      if (/(^|\/)(node_modules|\.worktrees|\.output)\//.test(path)) continue
      seen++
      if (importsPlaywright.test(await read(path))) offenders.push(path)
    }
    expect(seen).toBeGreaterThan(0)
    expect(offenders).toEqual([])
  })

  test('the journeys are named so `bun test` skips them, and a workspace-free folder holds them', async () => {
    const journeys: string[] = []
    for await (const path of new Glob('e2e/**/*.journey.ts').scan({ cwd: root })) journeys.push(path)
    expect(journeys.length).toBeGreaterThan(0)
    expect(journeys.every((path) => !/\.(test|spec)\.|_(test|spec)\./.test(path))).toBe(true)
  })
})
