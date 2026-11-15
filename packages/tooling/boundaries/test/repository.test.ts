import { afterAll, describe, expect, test } from 'bun:test'
import { readWorkspaces, unlistedPackages } from '@tc96/package-checks'
import { mkdir, mkdtemp, rm } from 'node:fs/promises'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import {
  boundaryViolations,
  catalogViolations,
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

describe('B16: a dependency shared by two workspaces comes from the root catalog (ADR-0010)', () => {
  const lock = (packages: Record<string, string>) =>
    `{\n  "lockfileVersion": 1,\n  "packages": {\n${Object.entries(packages)
      .map(([key, id]) => `    ${JSON.stringify(key)}: [${JSON.stringify(id)}, "", {}, "sha512-x"],\n`)
      .join('')}  },\n}\n`
  const infra = (name: string, fields: object) => ({ name, tc96: { family: null, kind: 'infra' }, ...fields })
  /** Two workspaces that share zod (one as a peer), one dependency of a single workspace, vite only through overrides. */
  const shared = (patch: Record<string, string | object> = {}) =>
    repositoryOnDisk({
      'package.json': {
        name: 'fixture',
        workspaces: ['packages/*'],
        catalog: { vite: '8.3.8', zod: '4.6.7' },
        overrides: { vite: 'catalog:' },
      },
      'packages/a/package.json': infra('@fx/a', { dependencies: { zod: 'catalog:', clsx: '2.1.1' } }),
      'packages/b/package.json': infra('@fx/b', { peerDependencies: { zod: 'catalog:' } }),
      'bun.lock': lock({
        clsx: 'clsx@2.1.1',
        vite: 'vite@8.3.8',
        zod: 'zod@4.6.7',
        '@fx/a': '@fx/a@workspace:packages/a',
      }),
      ...patch,
    })

  test('passes: shared deps on catalog: (peers included), a single-workspace dep in place, vite used by overrides', async () => {
    expect(catalogViolations(await shared())).toEqual([])
  })

  test('a literal version re-added to one of the workspaces that share a dependency, in any field', async () => {
    const root = await shared({
      'packages/b/package.json': infra('@fx/b', {
        devDependencies: { zod: '4.6.7', clsx: '2.1.1' },
        peerDependencies: { zod: '^4' },
      }),
    })
    expect(catalogViolations(root)).toEqual([
      'packages/a/package.json: dependencies.clsx is "2.1.1", declared by 2 workspaces: use catalog: (B16)',
      'packages/b/package.json: devDependencies.zod is "4.6.7", declared by 2 workspaces: use catalog: (B16)',
      'packages/b/package.json: devDependencies.clsx is "2.1.1", declared by 2 workspaces: use catalog: (B16)',
      'packages/b/package.json: peerDependencies.zod is "^4", declared by 2 workspaces: use catalog: (B16)',
    ])
  })

  test('a catalog entry that is a range, a tag or a protocol, and one no workspace uses', async () => {
    const root = await shared({
      'package.json': {
        name: 'fixture',
        workspaces: ['packages/*'],
        catalog: { vite: '^8.3.8', zod: '4.6.7', react: 'latest', '@fx/x': 'workspace:*', clsx: '~2.1.1' },
        overrides: { vite: 'catalog:' },
      },
      'packages/a/package.json': infra('@fx/a', { dependencies: { zod: 'catalog:', clsx: 'catalog:' } }),
    })
    expect(catalogViolations(root)).toEqual([
      'package.json: catalog.vite is "^8.3.8", not an exact version (B16)',
      'package.json: catalog.react is "latest", not an exact version (B16)',
      'package.json: catalog.@fx/x is "workspace:*", not an exact version (B16)',
      'package.json: catalog.clsx is "~2.1.1", not an exact version (B16)',
      'package.json: catalog.react is used by no workspace (B16)',
      'package.json: catalog.@fx/x is used by no workspace (B16)',
      `bun.lock: vite resolves to 8.3.8, not the catalog's ^8.3.8: run bun install (B16)`,
      `bun.lock: clsx resolves to 2.1.1, not the catalog's ~2.1.1: run bun install (B16)`,
    ])
  })

  test('named catalogs, a catalog: with no entry, and catalog, overrides or resolutions in a workspace', async () => {
    const root = await shared({
      'package.json': {
        name: 'fixture',
        workspaces: ['packages/*'],
        catalog: { vite: '8.3.8', zod: '4.6.7' },
        catalogs: { testing: { 'happy-dom': '21.0.4' } },
        overrides: { vite: 'catalog:' },
      },
      'packages/a/package.json': infra('@fx/a', {
        dependencies: { zod: 'catalog:testing', clsx: 'catalog:' },
        catalog: { zod: '4.6.7' },
        overrides: { zod: '4.6.7' },
        resolutions: { zod: '4.6.7' },
      }),
    })
    expect(catalogViolations(root)).toEqual([
      'package.json: catalogs (one default catalog, the top-level catalog: no named catalog, B16)',
      'packages/a/package.json: catalog (only the root package.json declares it, B16)',
      'packages/a/package.json: overrides (only the root package.json declares it, B16)',
      'packages/a/package.json: resolutions (only the root package.json declares it, B16)',
      'packages/a/package.json: dependencies.zod is "catalog:testing" (only the default catalog:, B16)',
      'packages/a/package.json: dependencies.clsx is catalog: with no entry in the root catalog (B16)',
    ])
  })

  test('the catalog under workspaces instead of the top level', async () => {
    const root = await shared({
      'package.json': {
        name: 'fixture',
        workspaces: { packages: ['packages/*'], catalog: { zod: '4.6.7' } },
        catalog: { vite: '8.3.8', zod: '4.6.7' },
        overrides: { vite: 'catalog:' },
      },
    })
    expect(catalogViolations(root)).toEqual([
      'package.json: workspaces.catalog (the catalog is the top-level catalog of the root, B16)',
    ])
  })

  test('a dependency field in the root package.json: the root holds catalog and overrides only', async () => {
    const root = await shared({
      'package.json': {
        name: 'fixture',
        workspaces: ['packages/*'],
        catalog: { vite: '8.3.8', zod: '4.6.7' },
        overrides: { vite: 'catalog:' },
        dependencies: { zod: 'catalog:' },
        devDependencies: { typescript: '7.0.2' },
      },
    })
    expect(catalogViolations(root)).toEqual([
      'package.json: dependencies (the root is no workspace and declares no dependency: catalog and overrides only, B16)',
      'package.json: devDependencies (the root is no workspace and declares no dependency: catalog and overrides only, B16)',
    ])
  })

  test('a catalog entry bun.lock does not resolve, unless only an optional peer uses it', async () => {
    const root = await shared({
      'package.json': {
        name: 'fixture',
        workspaces: ['packages/*'],
        catalog: { clsx: '2.1.1', 'drizzle-seed': '0.3.1', vite: '8.3.8', zod: '4.6.7' },
        overrides: { vite: 'catalog:' },
      },
      'packages/a/package.json': infra('@fx/a', { dependencies: { zod: 'catalog:', clsx: 'catalog:' } }),
      'packages/b/package.json': infra('@fx/b', {
        peerDependencies: { zod: 'catalog:', 'drizzle-seed': 'catalog:' },
        peerDependenciesMeta: { 'drizzle-seed': { optional: true } },
      }),
      'bun.lock': lock({ vite: 'vite@8.3.8', zod: 'zod@4.6.7' }),
    })
    expect(catalogViolations(root)).toEqual(['package.json: catalog.clsx is not in bun.lock: run bun install (B16)'])
  })

  test('a catalog package that bun.lock resolves twice: one hoisted copy, through a root override', async () => {
    const root = await shared({
      'bun.lock': lock({
        clsx: 'clsx@2.1.1',
        vite: 'vite@8.3.8',
        zod: 'zod@4.6.7',
        'some-lib/zod': 'zod@3.25.76',
      }),
    })
    expect(catalogViolations(root)).toEqual([
      'bun.lock: zod resolves to 3.25.76, 4.6.7 (one hoisted copy: add overrides.zod = "catalog:" to the root, B16)',
    ])
  })

  test('the real manifests pass, and fail when one workspace takes a literal version back', async () => {
    const read = (path: string) => JSON.parse(readFileSync(join(ROOT, path), 'utf8')) as Record<string, unknown>
    const paths = ['package.json', ...readWorkspaces(ROOT).map(({ manifestPath }) => manifestPath)]
    const manifests = Object.fromEntries(paths.map((path) => [path, read(path)]))
    const lockfile = readFileSync(join(ROOT, 'bun.lock'), 'utf8')
    expect(catalogViolations(await repositoryOnDisk({ ...manifests, 'bun.lock': lockfile }))).toEqual([])

    const web = manifests['apps/web/package.json'] as { devDependencies: Record<string, string> }
    const drifted = await repositoryOnDisk({
      ...manifests,
      'bun.lock': lockfile,
      'apps/web/package.json': { ...web, devDependencies: { ...web.devDependencies, typescript: '6.0.3' } },
    })
    expect(catalogViolations(drifted)).toEqual([
      expect.stringMatching(
        /^apps\/web\/package\.json: devDependencies\.typescript is "6\.0\.3", declared by \d+ workspaces: use catalog: \(B16\)$/,
      ),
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
