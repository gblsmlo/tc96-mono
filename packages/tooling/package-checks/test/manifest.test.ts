import { afterAll, describe, expect, test } from 'bun:test'
import { mkdir, mkdtemp, rm } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { manifestProblems, parseWorkspace, readWorkspaces, unlistedPackages } from '../src'

const ROOT = resolve(import.meta.dir, '../../../..')
const OUTPUT = join(import.meta.dir, '..', '.test-output')

const fixtureWorkspace = (json: Record<string, unknown>, dir = 'packages/x/thing') => parseWorkspace(dir, json)
const created: string[] = []

afterAll(() => Promise.all(created.map((dir) => rm(dir, { recursive: true, force: true }))))

describe('the tc96 manifests of the repository', () => {
  const workspaces = readWorkspaces(ROOT)

  test('every workspace of the root list carries a valid manifest (B1)', () => {
    expect(workspaces.flatMap(manifestProblems)).toEqual([])
  })

  test('every package under packages/ is a listed workspace, so none escapes the rules', () => {
    expect(unlistedPackages(ROOT, workspaces)).toEqual([])
  })

  // `schemas` is a contract with its
  // `./env` entry (T49), its `./access` entry (AUTHZ-01), its `./errors` and `./organization` entries and no `./tables` (phase 2), and actions has its browser
  // entry and its ./server entry. The apps fence the other side of auth with `forbidden` (issue #77).
  test('each workspace declares the family, kind and platforms of the TPL-01 table (item 4, decision 2)', () => {
    expect(Object.fromEntries(workspaces.map(({ dir, tc96 }) => [dir, tc96]))).toEqual({
      'apps/admin': {
        family: null,
        kind: 'app',
        forbidden: ['@tc96/auth-api', '@tc96/auth-config', '@tc96/database'],
      },
      'apps/api': {
        family: null,
        kind: 'app',
        forbidden: ['@tc96/auth-actions', '@tc96/auth-hooks', '@tc96/ui'],
      },
      'apps/desktop': {
        family: null,
        kind: 'app',
        forbidden: ['@tc96/auth-api', '@tc96/auth-config', '@tc96/database'],
      },
      'apps/mobile': {
        family: null,
        kind: 'app',
        forbidden: ['@tc96/auth-api', '@tc96/auth-config', '@tc96/database', '@tc96/observability', '@tc96/ui'],
      },
      'apps/playwright': { family: null, kind: 'runner' },
      'apps/web': {
        family: null,
        kind: 'app',
        forbidden: ['@tc96/auth-api', '@tc96/auth-config', '@tc96/database', '@tc96/observability'],
      },
      'packages/auth/actions': { family: 'auth', kind: 'client', platform: { '.': 'browser', './server': 'server' } },
      'packages/auth/api': { family: 'auth', kind: 'sdk', platform: { '.': 'server' } },
      'packages/auth/config': { family: 'auth', kind: 'sdk', platform: { '.': 'server' } },
      'packages/auth/hooks': { family: 'auth', kind: 'client', platform: { '.': 'browser' } },
      'packages/auth/schemas': {
        family: 'auth',
        kind: 'contract',
        platform: {
          './access': 'isomorphic',
          './env': 'isomorphic',
          './errors': 'isomorphic',
          './organization': 'isomorphic',
          './validators': 'isomorphic',
        },
      },
      'packages/config': { family: null, kind: 'kit' },
      'packages/core/activity': { family: 'activity', kind: 'domain' },
      'packages/core/jobs': { family: 'jobs', kind: 'domain' },
      'packages/core/tasks': { family: 'tasks', kind: 'domain' },
      'packages/core/users': { family: 'users', kind: 'domain' },
      'packages/infra/ai': { family: null, kind: 'infra' },
      'packages/infra/database': { family: null, kind: 'infra' },
      'packages/infra/env': { family: null, kind: 'infra' },
      'packages/infra/helpers': { family: null, kind: 'infra' },
      'packages/infra/observability': { family: null, kind: 'infra' },
      'packages/infra/resend': { family: null, kind: 'infra' },
      'packages/infra/storage': { family: null, kind: 'infra' },
      'packages/infra/vocabulary': { family: null, kind: 'infra' },
      'packages/tooling/agent-docs': { family: null, kind: 'runner' },
      'packages/tooling/dev-proxy': { family: null, kind: 'runner' },
      'packages/tooling/env-leak-check': { family: null, kind: 'runner' },
      'packages/tooling/hooks': { family: null, kind: 'runner' },
      'packages/tooling/lint-rules': { family: null, kind: 'kit' },
      'packages/tooling/package-checks': { family: null, kind: 'kit' },
      'packages/tooling/template': { family: null, kind: 'runner' },
      'packages/tooling/test-kit': { family: null, kind: 'kit' },
      'packages/ui': { family: null, kind: 'ui' },
    })
  })

  test('every exports value of the auth family points at its TypeScript source, with no build', () => {
    const auth = workspaces.filter(({ dir }) => dir.startsWith('packages/auth/'))
    expect(auth.flatMap(({ dir, exportPaths }) => Object.values(exportPaths).map((path) => `${dir}: ${path}`))).toEqual(
      auth.flatMap(({ dir, exportPaths }) =>
        Object.values(exportPaths)
          .filter((path) => /^\.\/src\/.+\.tsx?$/.test(path))
          .map((path) => `${dir}: ${path}`),
      ),
    )
  })
})

describe('B1 refuses an incomplete or wrong manifest', () => {
  const contract = (fields: Record<string, unknown>) =>
    fixtureWorkspace({ name: '@fx/thing', private: true, exports: { '.': './src/index.ts' }, ...fields })
  const tooling = (tc96: unknown) =>
    fixtureWorkspace({ name: '@fx/tool', private: true, tc96 }, 'packages/tooling/tool')

  test('a valid contract manifest and a valid tooling manifest pass', () => {
    expect(
      manifestProblems(contract({ tc96: { family: 'x', kind: 'contract', platform: { '.': 'isomorphic' } } })),
    ).toEqual([])
    expect(manifestProblems(tooling({ family: null, kind: 'kit' }))).toEqual([])
  })

  test('each of the nine kinds is accepted', () => {
    for (const kind of ['app', 'domain', 'infra', 'contract', 'sdk', 'client', 'ui', 'runner', 'kit']) {
      const platform = ['contract', 'sdk', 'client'].includes(kind) ? { '.': 'server' } : undefined
      expect(manifestProblems(contract({ tc96: { family: null, kind, ...(platform && { platform }) } }))).toEqual([])
    }
  })

  test('no manifest at all', () => {
    expect(manifestProblems(tooling(undefined))).toEqual([
      'packages/tooling/tool/package.json: no tc96 manifest (B1: every workspace declares tc96)',
    ])
  })

  test('no kind, or a kind outside the nine', () => {
    expect(manifestProblems(tooling({ family: null }))).toEqual([
      'packages/tooling/tool/package.json: no tc96.kind (B1: every workspace has a kind)',
    ])
    expect(manifestProblems(tooling({ family: null, kind: 'core' }))).toEqual([
      'packages/tooling/tool/package.json: tc96.kind "core" is not one of app, domain, infra, contract, sdk, client, ui, runner, kit (B1)',
    ])
  })

  test('family left out instead of written as null', () => {
    expect(manifestProblems(tooling({ kind: 'kit' }))).toEqual([
      'packages/tooling/tool/package.json: no tc96.family (B1: family is explicit, null for a workspace of no family)',
    ])
  })

  test('an exports entry without a platform, and a platform without an exports entry', () => {
    const workspace = fixtureWorkspace({
      name: '@fx/thing',
      private: true,
      exports: { '.': './src/index.ts', './server': './src/server.ts' },
      tc96: { family: 'x', kind: 'client', platform: { '.': 'browser', './edge': 'server' } },
    })
    expect(manifestProblems(workspace)).toEqual([
      'packages/x/thing/package.json: exports entry "./server" has no tc96.platform (B1)',
      'packages/x/thing/package.json: tc96.platform "./edge" has no exports entry (B1)',
    ])
  })

  test('a platform is required per entry only of a contract, sdk or client', () => {
    expect(manifestProblems(contract({ tc96: { family: null, kind: 'infra' } }))).toEqual([])
    expect(manifestProblems(contract({ tc96: { family: 'x', kind: 'sdk' } }))).toEqual([
      'packages/x/thing/package.json: exports entry "." has no tc96.platform (B1)',
    ])
  })

  test('a platform value outside the three', () => {
    expect(manifestProblems(contract({ tc96: { family: 'x', kind: 'sdk', platform: { '.': 'edge' } } }))).toEqual([
      'packages/x/thing/package.json: tc96.platform "." is "edge", not one of isomorphic, browser, server (B1)',
    ])
  })

  test('a contract, sdk or client without an exports field', () => {
    const workspace = fixtureWorkspace({ name: '@fx/thing', private: true, tc96: { family: 'x', kind: 'contract' } })
    expect(manifestProblems(workspace)).toEqual([
      'packages/x/thing/package.json: a contract without an exports field (B1: every entry is declared, with its platform)',
    ])
  })

  test('an unknown field, a forbidden list that is no list', () => {
    expect(manifestProblems(tooling({ family: null, kind: 'kit', facade: ['auth'], forbidden: 'react' }))).toEqual([
      'packages/tooling/tool/package.json: tc96.facade is not a manifest field (B1)',
      'packages/tooling/tool/package.json: tc96.forbidden is not a list of npm names (B1)',
    ])
  })
})

describe('parseWorkspace reads the path of each exports entry', () => {
  test('a string, a subpath map, and conditions objects', () => {
    expect(parseWorkspace('a', { exports: './src/index.ts' }).exportPaths).toEqual({ '.': './src/index.ts' })
    expect(
      parseWorkspace('a', {
        exports: { '.': './src/index.ts', './server': { types: './dist/server.d.ts', default: './dist/server.js' } },
      }).exportPaths,
    ).toEqual({ '.': './src/index.ts', './server': './dist/server.js' })
    expect(parseWorkspace('a', { exports: { import: './src/index.ts' } }).exportPaths).toEqual({
      '.': './src/index.ts',
    })
    expect(parseWorkspace('a', {}).exportPaths).toEqual({})
  })
})

describe('B1 refuses a package under packages/ that the root does not list', () => {
  test('an unlisted packages/tooling/x is reported; node_modules, dist and .test-output are not packages', async () => {
    await mkdir(OUTPUT, { recursive: true })
    const root = await mkdtemp(join(OUTPUT, 'unlisted-'))
    created.push(root)
    const write = (path: string, json: object) => Bun.write(join(root, path), JSON.stringify(json))
    await write('package.json', { name: 'fixture', private: true, workspaces: ['packages/auth/*'] })
    await write('packages/auth/core/package.json', {
      name: '@fx/core',
      private: true,
      tc96: { family: 'auth', kind: 'kit' },
    })
    await write('packages/tooling/x/package.json', { name: '@fx/x', private: true })
    await write('packages/auth/core/node_modules/dep/package.json', { name: 'dep' })
    await write('packages/auth/core/dist/package.json', { name: 'built' })
    await write('packages/auth/core/.test-output/pack/package.json', { name: 'packed' })

    expect(unlistedPackages(root, readWorkspaces(root))).toEqual([
      'packages/tooling/x/package.json: not in the workspaces of the root package.json (B1: no package escapes the rules)',
    ])
  })
})
