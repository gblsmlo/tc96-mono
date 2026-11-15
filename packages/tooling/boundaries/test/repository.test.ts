import { afterAll, describe, expect, test } from 'bun:test'
import { readWorkspaces, unlistedPackages } from '@tc96/package-checks'
import { mkdir, mkdtemp, rm } from 'node:fs/promises'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import {
  boundaryViolations,
  domPreloadViolations,
  duplicateTestFiles,
  LINT_BEGIN,
  LINT_END,
  lintDrift,
  main,
  readRepository,
  rootToolchainViolations,
  writeLint,
} from '../src'

const ROOT = resolve(import.meta.dir, '../../../..')
const OUTPUT = join(import.meta.dir, '..', '.test-output')
const created: string[] = []

afterAll(() => Promise.all(created.map((dir) => rm(dir, { recursive: true, force: true }))))

const BUNFIG = ['[lint]', LINT_BEGIN, LINT_END, ''].join('\n')

/** A repository on disk: a root package.json listing `packages/*`, one valid workspace, and `files` on top. */
const repositoryOnDisk = async (files: Record<string, string | object> = {}) => {
  await mkdir(OUTPUT, { recursive: true })
  const root = await mkdtemp(join(OUTPUT, 'repo-'))
  created.push(root)
  const all: Record<string, string | object> = {
    'package.json': { name: 'fixture', private: true, workspaces: ['apps/*', 'packages/*'] },
    'bunfig.toml': BUNFIG,
    'packages/env/package.json': {
      name: '@fx/env',
      exports: { '.': './src/index.ts' },
      tc96: { family: null, kind: 'infra' },
    },
    'packages/env/src/index.ts': 'export const env = 1\n',
    ...files,
  }
  for (const [path, content] of Object.entries(all)) {
    await Bun.write(join(root, path), typeof content === 'string' ? content : JSON.stringify(content))
  }
  return root
}

describe('B12: the root carries no Vite+ and no vendored package', () => {
  test('a clean root passes, the upstream vite in catalog and overrides included', async () => {
    const root = await repositoryOnDisk({
      'package.json': {
        name: 'fixture',
        workspaces: ['packages/*'],
        catalog: { vite: '8.3.8' },
        overrides: { vite: 'catalog:' },
      },
    })
    expect(rootToolchainViolations(root)).toEqual([])
  })

  test('vite-plus, a vite aliased to vite-plus-core, and a root vite.config.ts', async () => {
    const root = await repositoryOnDisk({
      'package.json': {
        name: 'fixture',
        workspaces: ['packages/*'],
        devDependencies: { 'vite-plus': '1.4.0' },
        catalog: { vite: 'npm:@voidzero-dev/vite-plus-core@1.4.0' },
      },
      'vite.config.ts': 'export default {}\n',
    })
    expect(rootToolchainViolations(root)).toEqual([
      'package.json: devDependencies.vite-plus (the root carries no Vite+, B12)',
      'package.json: catalog.vite (the root carries no Vite+, B12)',
      'vite.config.ts: exists (the root carries no Vite+, B12)',
    ])
  })

  test('a workspace that declares vite-plus, or aliases vite to @voidzero-dev/*', async () => {
    const root = await repositoryOnDisk({
      'packages/env/package.json': {
        name: '@fx/env',
        tc96: { family: null, kind: 'infra' },
        devDependencies: { 'vite-plus': '1.4.0', vite: 'npm:@voidzero-dev/vite-plus-core@1.4.0' },
      },
    })
    expect(rootToolchainViolations(root)).toEqual([
      'packages/env/package.json: devDependencies.vite-plus (no workspace carries Vite+, B12)',
      'packages/env/package.json: devDependencies.vite (no workspace carries Vite+, B12)',
    ])
  })

  test('a vendor/ folder and a file: tarball, in a root override and in a workspace dependency', async () => {
    const root = await repositoryOnDisk({
      'package.json': { name: 'fixture', workspaces: ['packages/*'], overrides: { '@x/a': 'file:./vendor/a.tgz' } },
      'packages/env/package.json': {
        name: '@fx/env',
        tc96: { family: null, kind: 'infra' },
        dependencies: { '@x/b': 'file:../../vendor/b.tgz' },
      },
      'vendor/README.md': 'tarballs\n',
    })
    expect(rootToolchainViolations(root)).toEqual([
      'package.json: overrides.@x/a (no file: tarball, a package is a workspace, B12)',
      'packages/env/package.json: dependencies.@x/b (no file: tarball, a package is a workspace, B12)',
      'vendor/: exists (no vendored package, B12)',
    ])
  })
})

describe('every package under packages/ and apps/ is a listed workspace', () => {
  test('an unlisted apps/x and packages/tooling/y are reported', async () => {
    const root = await repositoryOnDisk({
      'package.json': { name: 'fixture', workspaces: ['packages/env'] },
      'apps/x/package.json': { name: '@fx/x' },
      'packages/tooling/y/package.json': { name: '@fx/y' },
    })
    expect(unlistedPackages(root, readWorkspaces(root))).toEqual([
      'apps/x/package.json: not in the workspaces of the root package.json (B1: no package escapes the rules)',
      'packages/tooling/y/package.json: not in the workspaces of the root package.json (B1: no package escapes the rules)',
    ])
  })
})

describe('an .astro file on disk is read', () => {
  test('the frontmatter of a page answers to the rules; its template does not', async () => {
    const root = await repositoryOnDisk({
      'apps/site/package.json': { name: '@fx/site', tc96: { family: null, kind: 'app' } },
      'apps/site/src/pages/index.astro': `---\nimport { env } from '@fx/env'\n---\n\n<p>import { z } from 'zod'</p>\n`,
    })
    const repository = readRepository(root)
    expect(Object.keys(repository.files).filter((file) => file.endsWith('.astro'))).toEqual([
      'apps/site/src/pages/index.astro',
    ])
    expect(boundaryViolations(repository)).toEqual([
      'apps/site/src/pages/index.astro: @fx/env (not declared in dependencies or peerDependencies of @fx/site, B3)',
    ])
  })
})

describe('the DOM stays with the packages that render', () => {
  test('a root [test] preload, and a DOM preload in a workspace with no browser entry', async () => {
    const root = await repositoryOnDisk({
      'bunfig.toml': `[test]\npreload = ["./setup.ts"]\n${BUNFIG}`,
      'packages/sdk/package.json': {
        name: '@fx/sdk',
        exports: { '.': './src/index.ts' },
        tc96: { family: 'x', kind: 'sdk', platform: { '.': 'server' } },
      },
      'packages/sdk/bunfig.toml': '[test]\npreload = ["@tc96/test-kit/happy-dom"]\n',
    })
    expect(domPreloadViolations(root, readWorkspaces(root))).toEqual([
      'bunfig.toml: [test] preload ./setup.ts (the root preloads nothing: the DOM stays with the packages that render)',
      'packages/sdk/bunfig.toml: [test] preload @tc96/test-kit/happy-dom registers a DOM (@fx/sdk has no browser entry: its tests run without a DOM)',
    ])
  })
})

describe('no two test/ files with the same content', () => {
  test('a helper copied between two workspaces', async () => {
    const root = await repositoryOnDisk({
      'packages/a/package.json': { name: '@fx/a', tc96: { family: null, kind: 'infra' } },
      'packages/b/package.json': { name: '@fx/b', tc96: { family: null, kind: 'infra' } },
      'packages/a/test/helper.ts': 'export const helper = 1\n',
      'packages/b/test/helper.ts': 'export const helper = 1\n',
    })
    expect(duplicateTestFiles(root, readWorkspaces(root))).toEqual([
      'packages/a/test/helper.ts, packages/b/test/helper.ts: the same content (a shared test file lives in a kit, AC-8)',
    ])
  })
})

describe('B13: bunfig.toml [lint] is what --write-lint generates', () => {
  test('the real bunfig.toml carries the generated region', () => {
    expect(lintDrift(readFileSync(join(ROOT, 'bunfig.toml'), 'utf8'), readWorkspaces(ROOT))).toEqual([])
  })

  test('a hand edit inside the region fails; --write-lint rewrites only the region', async () => {
    const root = await repositoryOnDisk({
      'bunfig.toml': `# kept\n[lint]\n${LINT_BEGIN}\n# by hand\n${LINT_END}\n# kept too\n`,
    })
    const before = readFileSync(join(root, 'bunfig.toml'), 'utf8')
    expect(lintDrift(before, readWorkspaces(root))).toEqual([
      'bunfig.toml: [lint] differs from what --write-lint generates: run bun run lint:generate (B13)',
    ])

    expect(writeLint(root)).toEqual({ written: true, problems: [] })
    const after = readFileSync(join(root, 'bunfig.toml'), 'utf8')
    expect(after.startsWith(`# kept\n[lint]\n${LINT_BEGIN}\n[[lint.overrides]]\nfiles = ["apps/**"]`)).toBe(true)
    expect(after.endsWith(`${LINT_END}\n# kept too\n`)).toBe(true)
    expect(after).not.toContain('# by hand')
    expect(lintDrift(after, readWorkspaces(root))).toEqual([])
  })

  test('with an invalid manifest, --write-lint writes nothing and the CLI exits 1', async () => {
    const root = await repositoryOnDisk({ 'packages/env/package.json': { name: '@fx/env', tc96: { family: null } } })
    const errors: string[] = []
    expect(main(['--write-lint'], { root, log: () => {}, error: (line) => errors.push(line) })).toBe(1)
    expect(errors).toEqual(['packages/env/package.json: no tc96.kind (B1: every workspace has a kind)'])
    expect(readFileSync(join(root, 'bunfig.toml'), 'utf8')).toBe(BUNFIG)
  })
})

describe('the CLI', () => {
  test('exits 0 on a repository that holds every rule, 1 with the list of violations otherwise', async () => {
    const lines: string[] = []
    const io = { log: (line: string) => lines.push(line), error: (line: string) => lines.push(line) }
    const clean = await repositoryOnDisk()
    expect(writeLint(clean).problems).toEqual([])
    expect(main([], { root: clean, ...io })).toBe(0)
    expect(lines).toEqual(['boundaries: every rule holds'])

    lines.length = 0
    const broken = await repositoryOnDisk({ 'vite.config.ts': 'export default {}\n' })
    expect(writeLint(broken).problems).toEqual([])
    expect(main([], { root: broken, ...io })).toBe(1)
    expect(lines).toEqual(['vite.config.ts: exists (the root carries no Vite+, B12)'])
  })

  test('an unknown argument exits 1 with the usage', () => {
    const errors: string[] = []
    expect(main(['--nope'], { root: ROOT, log: () => {}, error: (line) => errors.push(line) })).toBe(1)
    expect(errors[0]).toStartWith('Unknown arguments: --nope')
  })
})
