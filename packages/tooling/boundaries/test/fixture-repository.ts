import { parseWorkspace, type Workspace } from '@tc96/package-checks'
import type { Repository } from '../src'

/**
 * A repository in the template's shape that holds every rule, so a test that adds one offending line or field proves
 * that line alone is refused: three apps (the web with two features and an `.astro` page), a domain, two infra, the
 * auth family (contract, sdk, client), two ui, a kit and a runner. Every name is `@fx/*`, so the fixtures quoted in the
 * tests never name a real workspace.
 */

type PackageJson = Record<string, unknown>

const PACKAGES: Record<string, PackageJson> = {
  'apps/api': {
    name: '@fx/api',
    exports: { './app': './src/app.ts' },
    tc96: { family: null, kind: 'app' },
    dependencies: { '@fx/users': 'workspace:*', '@fx/auth-sdk': 'workspace:*', '@fx/db': 'workspace:*' },
  },
  'apps/admin': {
    name: '@fx/admin',
    tc96: { family: null, kind: 'app' },
    dependencies: { '@fx/ui': 'workspace:*' },
    devDependencies: { '@fx/api': 'workspace:*', '@fx/kit': 'workspace:*' },
  },
  'apps/web': {
    name: '@fx/web',
    tc96: { family: null, kind: 'app' },
    dependencies: { '@fx/auth-client': 'workspace:*', '@fx/ui': 'workspace:*' },
  },
  'packages/core/users': {
    name: '@fx/users',
    exports: { '.': './src/index.ts' },
    tc96: { family: 'users', kind: 'domain' },
  },
  // ADR-0011: the domain declares a port and imports no infra; the store implements it, with the domain's types.
  'packages/infra/db': {
    name: '@fx/db',
    exports: { '.': './src/index.ts' },
    tc96: { family: null, kind: 'infra' },
    dependencies: { '@fx/env': 'workspace:*' },
    devDependencies: { '@fx/users': 'workspace:*' },
  },
  'packages/infra/env': {
    name: '@fx/env',
    exports: { '.': './src/index.ts' },
    tc96: { family: null, kind: 'infra' },
  },
  'packages/auth/contract': {
    name: '@fx/auth-contract',
    exports: { './validators': './src/validators/index.ts' },
    tc96: { family: 'auth', kind: 'contract', platform: { './validators': 'isomorphic' } },
    dependencies: { zod: '4.6.7' },
  },
  'packages/auth/sdk': {
    name: '@fx/auth-sdk',
    exports: { '.': './src/index.ts' },
    tc96: { family: 'auth', kind: 'sdk', platform: { '.': 'server' } },
    dependencies: { '@fx/auth-contract': 'workspace:*' },
    devDependencies: { '@fx/db': 'workspace:*', '@fx/kit': 'workspace:*' },
  },
  'packages/auth/client': {
    name: '@fx/auth-client',
    exports: { '.': './src/index.ts' },
    tc96: { family: 'auth', kind: 'client', platform: { '.': 'browser' }, forbidden: ['@fx/ui'] },
    dependencies: { '@fx/auth-contract': 'workspace:*', react: '19.3.1' },
  },
  'packages/ui': {
    name: '@fx/ui',
    exports: { './*': './src/components/*.tsx' },
    tc96: { family: null, kind: 'ui' },
    dependencies: { '@fx/utils': 'workspace:*' },
  },
  'packages/utils': {
    name: '@fx/utils',
    exports: { '.': './src/index.ts' },
    tc96: { family: null, kind: 'ui', platform: { '.': 'isomorphic' } },
  },
  'packages/tooling/kit': { name: '@fx/kit', private: true, tc96: { family: null, kind: 'kit' } },
  'packages/tooling/runner': {
    name: '@fx/runner',
    private: true,
    tc96: { family: null, kind: 'runner' },
    dependencies: { '@fx/kit': 'workspace:*', '@fx/db': 'workspace:*' },
  },
}

const FILES: Record<string, string[]> = {
  'apps/api/src/app.ts': [
    `import { users } from '@fx/users'`,
    `import { auth } from '@fx/auth-sdk'`,
    `import { db } from '@fx/db'`,
    `export const app = [users, auth, db]`,
  ],
  'apps/admin/src/client.ts': [
    `import type { App } from '@fx/api/app'`,
    `import { Button } from '@fx/ui/button'`,
    `import { routes } from 'astro:content'`,
    `export type Client = App`,
    `export const view = [Button, routes]`,
  ],
  'apps/admin/test/client.test.ts': [`import { kit } from '@fx/kit'`],
  'apps/web/src/page.ts': [`import { signIn } from '@fx/auth-client'`, `import { Button } from '@fx/ui/button'`],
  // The feature layout of an app (B15): a feature reached through its index.ts, deep imports only inside it.
  'apps/web/src/components/header.ts': [`import { Button } from '@fx/ui/button'`, `export const Header = Button`],
  'apps/web/src/features/auth/index.ts': [`export * from './lib/client'`],
  'apps/web/src/features/auth/lib/client.ts': [
    `import { signIn } from '@fx/auth-client'`,
    `import { Header } from '../../../components/header'`,
    `export const client = [signIn, Header]`,
  ],
  'apps/web/src/features/billing/index.ts': [`import { client } from '../auth'`, `export const billing = client`],
  // An .astro file is read by its frontmatter: the import quoted in its template is text.
  'apps/web/src/pages/sign-in.astro': [
    `---`,
    `import { client } from '../features/auth'`,
    `import { getCollection } from 'astro:content'`,
    `---`,
    ``,
    `<p>import { z } from 'zod'</p>`,
  ],
  'apps/web/test/client.test.ts': [`import { client } from '../src/features/auth/lib/client'`],
  'packages/core/users/src/index.ts': [
    `export type UsersGateway = { find: (id: number) => string }`,
    `export const findUser = (users: UsersGateway, id: number) => users.find(id)`,
    `export const users = findUser`,
  ],
  'packages/infra/db/src/index.ts': [`import { env } from '@fx/env'`, `export const db = env`],
  'packages/infra/db/src/users-store.ts': [
    `import type { UsersGateway } from '@fx/users'`,
    `export const usersStore: UsersGateway = { find: String }`,
  ],
  'packages/infra/db/test/users-store.test.ts': [
    `import { findUser } from '@fx/users'`,
    `export const found = findUser`,
  ],
  'packages/infra/env/src/index.ts': [`export const env = 1`],
  'packages/auth/contract/src/validators/index.ts': [`export * from './credentials'`],
  'packages/auth/contract/src/validators/credentials.ts': [`import { z } from 'zod'`, `export const email = z.email()`],
  'packages/auth/sdk/src/index.ts': [
    `import { email } from '@fx/auth-contract/validators'`,
    `import type { db } from '@fx/db'`,
    `import { readFile } from 'node:fs/promises'`,
    `export type Db = typeof db`,
    `export const auth = () => readFile(String(email))`,
  ],
  'packages/auth/sdk/test/auth.test.ts': [`import { kit } from '@fx/kit'`, `import { db } from '@fx/db'`],
  'packages/auth/client/src/index.ts': [
    `import { email } from '@fx/auth-contract/validators'`,
    `import { useState } from 'react'`,
    `export const signIn = () => window.location.assign(String([email, useState]))`,
  ],
  'packages/ui/src/components/button.tsx': [`import { cn } from '@fx/utils'`, `export const Button = cn`],
  'packages/utils/src/index.ts': [`export const cn = (...names: string[]) => names.join(' ')`],
  'packages/tooling/kit/src/index.ts': [`export const kit = 1`],
  'packages/tooling/runner/src/cli.ts': [
    `import { kit } from '@fx/kit'`,
    `import { db } from '@fx/db'`,
    `import { join } from 'node:path'`,
  ],
}

export type FixturePatch = {
  /** Fields merged into the `package.json` of a workspace, by directory (a new directory adds a workspace). */
  packages?: Record<string, PackageJson>
  /** Files added or replaced, by path, as lines. */
  files?: Record<string, string[]>
}

const workspacesOf = (packages: Record<string, PackageJson>): Workspace[] =>
  Object.entries(packages).map(([dir, json]) => parseWorkspace(dir, json))

/** The valid repository, with `patch` applied. */
export const fixtureRepository = ({ packages = {}, files = {} }: FixturePatch = {}): Repository => {
  const merged = { ...PACKAGES }
  for (const [dir, fields] of Object.entries(packages)) merged[dir] = { ...merged[dir], ...fields }
  const lines = { ...FILES, ...files }
  return {
    root: '/repo',
    workspaces: workspacesOf(merged),
    files: Object.fromEntries(Object.entries(lines).map(([path, code]) => [path, code.join('\n')])),
  }
}

/** The `package.json` of a fixture workspace, for a patch that extends one of its fields. */
export const fixturePackage = (dir: string): PackageJson => PACKAGES[dir] ?? {}
