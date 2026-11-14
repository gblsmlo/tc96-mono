import { describe, expect, test } from 'bun:test'
import { resolve } from 'node:path'
import { boundaryViolations, MATRIX, repositoryViolations } from '../src'
import { fixturePackage, fixtureRepository, type FixturePatch } from './fixture-repository'

const ROOT = resolve(import.meta.dir, '../../../..')

const violationsOf = (patch: FixturePatch) => boundaryViolations(fixtureRepository(patch))

const withDependencies = (dir: string, field: string, extra: Record<string, string>) => ({
  [dir]: { [field]: { ...((fixturePackage(dir)[field] as Record<string, string> | undefined) ?? {}), ...extra } },
})

describe('the real repository', () => {
  test('holds every rule: B1 to B14, the listed workspaces, no duplicated test file, no DOM where nothing renders', () => {
    expect(repositoryViolations(ROOT)).toEqual([])
  })
})

describe('the fixture repository', () => {
  test('holds every rule, so each test below proves its one offending line alone is refused', () => {
    expect(boundaryViolations(fixtureRepository())).toEqual([])
  })

  test('the matrix is the closed list of TEMPLATE.md section 5', () => {
    expect(MATRIX).toEqual({
      app: ['domain', 'infra', 'contract', 'sdk', 'client', 'ui'],
      domain: ['infra', 'contract'],
      infra: ['infra'],
      contract: [],
      sdk: ['contract', 'sdk'],
      client: ['contract', 'client'],
      ui: ['ui'],
      runner: ['domain', 'infra', 'contract', 'sdk', 'client', 'ui', 'kit'],
      kit: ['contract', 'kit'],
    })
  })
})

describe('B1 the manifest', () => {
  test('a workspace without a kind', () => {
    expect(violationsOf({ packages: { 'packages/infra/env': { tc96: { family: null } } } })).toEqual([
      'packages/infra/env/package.json: no tc96.kind (B1: every workspace has a kind)',
    ])
  })
})

// The three rules of the former root vite.config.ts lint block, now B2 of the runner.
describe('B2 keeps the rules of the former vite.config.ts', () => {
  test('MONO-02: a package never imports an app', () => {
    expect(
      violationsOf({
        packages: withDependencies('packages/core/users', 'devDependencies', { '@fx/api': 'workspace:*' }),
        files: { 'packages/core/users/src/app.ts': [`import type { App } from '@fx/api/app'`] },
      }),
    ).toEqual(['packages/core/users/src/app.ts: @fx/api/app (nobody imports an app, B2 (MONO-02))'])
  })

  test('infra never imports a domain', () => {
    expect(
      violationsOf({
        packages: withDependencies('packages/infra/env', 'devDependencies', { '@fx/users': 'workspace:*' }),
        files: { 'packages/infra/env/src/users.ts': [`import type { users } from '@fx/users'`] },
      }),
    ).toEqual(['packages/infra/env/src/users.ts: @fx/users (B2: infra never imports domain)'])
  })

  test('infra never imports the auth family: sdk, client or contract', () => {
    expect(
      violationsOf({
        packages: withDependencies('packages/infra/env', 'dependencies', {
          '@fx/auth-sdk': 'workspace:*',
          '@fx/auth-client': 'workspace:*',
          '@fx/auth-contract': 'workspace:*',
        }),
        files: {
          'packages/infra/env/src/auth.ts': [
            `import { auth } from '@fx/auth-sdk'`,
            `import { signIn } from '@fx/auth-client'`,
            `import { email } from '@fx/auth-contract/validators'`,
          ],
        },
      }),
    ).toEqual([
      'packages/infra/env/src/auth.ts: @fx/auth-sdk (B2: infra never imports sdk)',
      'packages/infra/env/src/auth.ts: @fx/auth-client (B2: infra never imports client)',
      'packages/infra/env/src/auth.ts: @fx/auth-contract/validators (B2: infra never imports contract)',
    ])
  })
})

describe('B2 the matrix', () => {
  test('an app imports another app only with a whole import type', () => {
    expect(
      violationsOf({
        packages: withDependencies('apps/web', 'dependencies', { '@fx/api': 'workspace:*' }),
        files: { 'apps/web/src/api.ts': [`import { app, type App } from '@fx/api/app'`] },
      }),
    ).toEqual(['apps/web/src/api.ts: @fx/api/app (nobody imports an app but with a whole import type, B2 (MONO-02))'])
  })

  test('a domain imports neither an sdk nor a ui', () => {
    expect(
      violationsOf({
        packages: withDependencies('packages/core/users', 'dependencies', {
          '@fx/auth-sdk': 'workspace:*',
          '@fx/ui': 'workspace:*',
        }),
        files: {
          'packages/core/users/src/x.ts': [
            `import { auth } from '@fx/auth-sdk'`,
            `import { Button } from '@fx/ui/button'`,
          ],
        },
      }),
    ).toEqual([
      'packages/core/users/src/x.ts: @fx/auth-sdk (B2: domain never imports sdk)',
      'packages/core/users/src/x.ts: @fx/auth-sdk (src never imports another family: users → auth, B6)',
      'packages/core/users/src/x.ts: @fx/ui/button (B2: domain never imports ui)',
    ])
  })

  test('a contract imports no workspace', () => {
    expect(
      violationsOf({
        packages: withDependencies('packages/auth/contract', 'dependencies', { '@fx/utils': 'workspace:*' }),
        files: { 'packages/auth/contract/src/validators/cn.ts': [`import { cn } from '@fx/utils'`] },
      }),
    ).toEqual(['packages/auth/contract/src/validators/cn.ts: @fx/utils (B2: contract never imports ui)'])
  })

  test('only an app imports a ui; a ui imports only a ui', () => {
    expect(
      violationsOf({
        packages: {
          ...withDependencies('packages/auth/sdk', 'dependencies', { '@fx/utils': 'workspace:*' }),
          ...withDependencies('packages/ui', 'dependencies', { '@fx/env': 'workspace:*' }),
        },
        files: {
          'packages/auth/sdk/src/cn.ts': [`import { cn } from '@fx/utils'`],
          'packages/ui/src/components/env.tsx': [`import { env } from '@fx/env'`],
        },
      }),
    ).toEqual([
      'packages/auth/sdk/src/cn.ts: @fx/utils (B2: sdk never imports ui)',
      'packages/ui/src/components/env.tsx: @fx/env (B2: ui never imports infra)',
    ])
  })

  test('an sdk imports infra only with import type, declared in devDependencies', () => {
    expect(
      violationsOf({
        packages: withDependencies('packages/auth/sdk', 'dependencies', { '@fx/env': 'workspace:*' }),
        files: {
          'packages/auth/sdk/src/db.ts': [`import { db } from '@fx/db'`],
          'packages/auth/sdk/src/env.ts': [`import type { env } from '@fx/env'`],
        },
      }),
    ).toEqual([
      'packages/auth/sdk/src/db.ts: @fx/db (not declared in dependencies or peerDependencies of @fx/auth-sdk, B3)',
      'packages/auth/sdk/src/db.ts: @fx/db (an sdk imports infra only with import type, declared in devDependencies, B2)',
      'packages/auth/sdk/src/env.ts: @fx/env (an sdk imports infra only with import type, declared in devDependencies, B2)',
    ])
  })
})

describe('B3 to B8', () => {
  test('B3: an import not declared', () => {
    expect(violationsOf({ files: { 'packages/infra/env/src/zod.ts': [`import { z } from 'zod'`] } })).toEqual([
      'packages/infra/env/src/zod.ts: zod (not declared in dependencies or peerDependencies of @fx/env, B3)',
    ])
  })

  test('B4: a cycle in the declared graph', () => {
    expect(
      violationsOf({ packages: withDependencies('packages/infra/env', 'dependencies', { '@fx/db': 'workspace:*' }) }),
    ).toEqual([
      'packages/infra/db/package.json: @fx/db → @fx/env → @fx/db (the declared graph between workspaces is acyclic, B4)',
    ])
  })

  test('B5: a client never imports an sdk', () => {
    expect(
      violationsOf({
        packages: withDependencies('packages/auth/client', 'dependencies', { '@fx/auth-sdk': 'workspace:*' }),
        files: { 'packages/auth/client/src/sdk.ts': [`import { auth } from '@fx/auth-sdk'`] },
      }),
    ).toEqual([
      'packages/auth/client/src/sdk.ts: @fx/auth-sdk (sdk and client never import each other: client → sdk, B5)',
    ])
  })

  test('B6: no import across two families', () => {
    expect(
      violationsOf({
        packages: withDependencies('packages/core/users', 'dependencies', { '@fx/auth-contract': 'workspace:*' }),
        files: { 'packages/core/users/src/auth.ts': [`import { email } from '@fx/auth-contract/validators'`] },
      }),
    ).toEqual([
      'packages/core/users/src/auth.ts: @fx/auth-contract/validators (src never imports another family: users → auth, B6)',
    ])
  })

  test('B7: a kit in dependencies, in src/**, or undeclared in test/** of a workspace that is not tooling', () => {
    expect(
      violationsOf({
        packages: withDependencies('packages/infra/env', 'dependencies', { '@fx/kit': 'workspace:*' }),
        files: {
          'packages/infra/env/src/kit.ts': [`import { kit } from '@fx/kit'`],
          'packages/core/users/test/kit.test.ts': [`import { kit } from '@fx/kit'`],
        },
      }),
    ).toEqual([
      'packages/infra/env/package.json: @fx/kit in dependencies (a kit is only a devDependency of a workspace that is not tooling, B7)',
      'packages/core/users/test/kit.test.ts: @fx/kit (not declared in any dependency field of @fx/users, B3)',
      'packages/core/users/test/kit.test.ts: @fx/kit (a kit in test/** is a devDependency of @fx/users, B7)',
      'packages/infra/env/src/kit.ts: @fx/kit (a kit is imported only from test/** of @fx/env, B7)',
    ])
  })

  test('B8: nobody imports or depends on a runner, in src/** or test/**', () => {
    expect(
      violationsOf({
        packages: withDependencies('apps/admin', 'devDependencies', { '@fx/runner': 'workspace:*' }),
        files: { 'apps/admin/test/runner.test.ts': [`import { run } from '@fx/runner'`] },
      }),
    ).toEqual([
      'apps/admin/package.json: @fx/runner in devDependencies (nobody depends on a runner, B8)',
      'apps/admin/test/runner.test.ts: @fx/runner (nobody imports a runner, B8)',
    ])
  })
})

describe('a relative import never leaves its workspace (phase 3 review)', () => {
  test('infra reaching an app and a domain through relative paths', () => {
    expect(
      violationsOf({
        files: {
          'packages/infra/db/src/escape.ts': [
            `import { app } from '../../../../apps/api/src/app'`,
            `import { users } from '../../../core/users/src'`,
            `import { env } from './index'`,
          ],
        },
      }),
    ).toEqual([
      'packages/infra/db/src/escape.ts: ../../../../apps/api/src/app (relative import leaves the workspace packages/infra/db: import the package by its name, B2)',
      'packages/infra/db/src/escape.ts: ../../../core/users/src (relative import leaves the workspace packages/infra/db: import the package by its name, B2)',
    ])
  })

  test('a test reaching another workspace, and an absolute path', () => {
    expect(
      violationsOf({
        files: {
          'packages/core/users/test/escape.test.ts': [
            `import { db } from '../../../infra/db/src'`,
            `import x from '/etc/x'`,
          ],
          'packages/core/users/test/inside.test.ts': [`import { users } from '../src'`],
        },
      }),
    ).toEqual([
      'packages/core/users/test/escape.test.ts: ../../../infra/db/src (relative import leaves the workspace packages/core/users: import the package by its name, B2)',
      'packages/core/users/test/escape.test.ts: /etc/x (relative import leaves the workspace packages/core/users: import the package by its name, B2)',
    ])
  })
})

describe('test/** answers to the matrix, the declarations and MONO-02 (phase 3 review)', () => {
  test('B2 and MONO-02 in a test: infra importing a domain, a package importing an app', () => {
    expect(
      violationsOf({
        packages: {
          ...withDependencies('packages/infra/env', 'devDependencies', { '@fx/users': 'workspace:*' }),
          ...withDependencies('packages/core/users', 'devDependencies', { '@fx/api': 'workspace:*' }),
        },
        files: {
          'packages/infra/env/test/users.test.ts': [`import { users } from '@fx/users'`],
          'packages/core/users/test/app.test.ts': [`import { app } from '@fx/api/app'`],
        },
      }),
    ).toEqual([
      'packages/core/users/test/app.test.ts: @fx/api/app (nobody imports an app, B2 (MONO-02))',
      'packages/infra/env/test/users.test.ts: @fx/users (B2: infra never imports domain)',
    ])
  })

  test('B3 in a test: an import declared in no dependency field', () => {
    expect(violationsOf({ files: { 'packages/infra/env/test/zod.test.ts': [`import { z } from 'zod'`] } })).toEqual([
      'packages/infra/env/test/zod.test.ts: zod (not declared in any dependency field of @fx/env, B3)',
    ])
  })

  test('the two allowances: a kit in devDependencies, and an sdk test building the infra it injects', () => {
    expect(fixtureRepository().files['packages/auth/sdk/test/auth.test.ts']).toContain(`import { db } from '@fx/db'`)
    expect(fixtureRepository().files['apps/admin/test/client.test.ts']).toContain(`import { kit } from '@fx/kit'`)
    expect(boundaryViolations(fixtureRepository())).toEqual([])
  })

  test('an import quoted in a string or template literal of a test is a fixture, not an import', () => {
    expect(
      violationsOf({
        files: {
          'packages/infra/env/test/fixture.test.ts': [
            "const quoted = `import { users } from '@fx/users'`",
            `const line = "import { app } from '@fx/api/app'"`,
            "const nested = `${`import { z } from 'zod'`}`",
          ],
        },
      }),
    ).toEqual([])
  })
})

describe('B5 in both directions', () => {
  test('an sdk never imports a client', () => {
    expect(
      violationsOf({
        packages: withDependencies('packages/auth/sdk', 'dependencies', { '@fx/auth-client': 'workspace:*' }),
        files: { 'packages/auth/sdk/src/client.ts': [`import { signIn } from '@fx/auth-client'`] },
      }),
    ).toEqual([
      'packages/auth/sdk/src/client.ts: @fx/auth-client (sdk and client never import each other: sdk → client, B5)',
    ])
  })

  test('an sdk test never imports a client either', () => {
    expect(
      violationsOf({
        packages: withDependencies('packages/auth/sdk', 'devDependencies', { '@fx/auth-client': 'workspace:*' }),
        files: { 'packages/auth/sdk/test/client.test.ts': [`import { signIn } from '@fx/auth-client'`] },
      }),
    ).toEqual([
      'packages/auth/sdk/test/client.test.ts: @fx/auth-client (sdk and client never import each other: sdk → client, B5)',
    ])
  })
})

describe('B9, B11 and B14', () => {
  test('B9: node:* in a browser entry, window in a server entry, React in an isomorphic one', () => {
    expect(
      violationsOf({
        files: {
          'packages/auth/client/src/index.ts': [
            `import { email } from '@fx/auth-contract/validators'`,
            `import { useState } from 'react'`,
            `import { readFile } from 'node:fs'`,
            `export const signIn = [email, useState, readFile]`,
          ],
          'packages/auth/sdk/src/index.ts': [
            `import { email } from '@fx/auth-contract/validators'`,
            `export const auth = () => [email, window.location.href]`,
          ],
          'packages/utils/src/index.ts': [`import { useState } from 'react'`, `export const cn = useState`],
        },
        packages: withDependencies('packages/utils', 'dependencies', { react: '19.3.1' }),
      }),
    ).toEqual([
      'packages/auth/sdk/src/index.ts: window (entry "." of @fx/auth-sdk is server: no window or document, B9)',
      'packages/auth/client/src/index.ts: node:fs (entry "." of @fx/auth-client is browser: no node:* or Node built-ins, B9)',
      'packages/utils/src/index.ts: react (entry "." of @fx/utils is isomorphic: no React, B9)',
    ])
  })

  test('B11: a tc96.forbidden package, subpath included', () => {
    expect(
      violationsOf({
        packages: withDependencies('packages/auth/client', 'dependencies', { '@fx/ui': 'workspace:*' }),
        files: { 'packages/auth/client/src/button.ts': [`import { Button } from '@fx/ui/button'`] },
      }),
    ).toEqual([
      'packages/auth/client/src/button.ts: @fx/ui/button (@fx/auth-client never imports @fx/ui, tc96.forbidden B11)',
      'packages/auth/client/src/button.ts: @fx/ui/button (B2: client never imports ui)',
    ])
  })

  test('B14: a dependency of packages/auth/* that no src/** imports (the T48 case of hooks)', () => {
    expect(
      violationsOf({
        packages: withDependencies('packages/auth/client', 'dependencies', { '@fx/auth-hooks-schemas': '1.0.0' }),
      }),
    ).toEqual([
      'packages/auth/client/package.json: @fx/auth-hooks-schemas in dependencies, imported by no src/** file (B14)',
    ])
  })

  test('B14 reads only packages/auth/*: an app may declare what only its config file uses', () => {
    expect(violationsOf({ packages: withDependencies('apps/web', 'dependencies', { nitro: '3.0.0' }) })).toEqual([])
  })
})

describe('the runner reads the source text of src/** and test/** only', () => {
  test('a virtual module of a framework is no package to declare', () => {
    expect(
      violationsOf({ files: { 'apps/web/src/content.ts': [`import { getCollection } from 'astro:content'`] } }),
    ).toEqual([])
  })
})
