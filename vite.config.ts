import { defineConfig } from 'vite-plus'

type Pattern = { group: string[]; message: string; allowTypeImports?: boolean }

const restrict = (...patterns: Pattern[]) => ({ 'no-restricted-imports': ['error', { patterns }] as ['error', object] })

const apps: Pattern = {
  group: ['@tc96/api', '@tc96/api/**', '@tc96/admin', '@tc96/admin/**', '**/apps/**'],
  message: 'packages/ never imports apps/ (MONO-02): the dependency goes apps → core → infra.',
}

// packages/infra knows no domain: a `@tc96/*` import is allowed only for another infra package.
const infraNeverCore: Pattern = {
  group: [
    '@tc96/*',
    '@tc96/**',
    '!@tc96/database',
    '!@tc96/database/**',
    '!@tc96/env',
    '!@tc96/env/**',
    '!@tc96/observability',
    '!@tc96/observability/**',
    '!@tc96/config',
    '!@tc96/config/**',
    '**/core/**',
  ],
  message: 'packages/infra knows no domain: it never imports packages/core.',
}

// The cross-cutting packages serve every domain, so none of them imports one.
const crossCuttingFiles = [
  'packages/core/activity/**',
  'packages/core/tags/**',
  'packages/core/links/**',
  'packages/core/saved-views/**',
  'packages/core/documents/**',
]
const crossCuttingNeverDomain: Pattern = {
  group: ['@tc96/tasks', '@tc96/tasks/**', '@tc96/agenda', '@tc96/agenda/**', '@tc96/notes', '@tc96/notes/**'],
  message: 'A cross-cutting package (activity, tags, links, saved-views, documents) imports no domain package.',
}

const domainQuery = ['@tc96/tasks/contract/query', '@tc96/agenda/contract/query', '@tc96/notes/contract/query']

// contract/query.ts reaches the browser: zod and other packages' contract/query only, no table.
const queryOnlyZod: Pattern = {
  group: [
    '@tc96/*',
    '@tc96/**',
    '!@tc96/*/contract/query',
    'drizzle-orm',
    'drizzle-orm/**',
    'bun',
    'bun:*',
    'node:*',
    './*',
    '../*',
  ],
  message: 'contract/query.ts reaches the browser: it imports only zod and other @tc96/*/contract/query, no table.',
}

// At runtime the admin takes from a core package only `contract/query` (a type import of anything else is erased).
const adminValueImports: Pattern = {
  group: ['@tc96/*', '@tc96/**', '!@tc96/api', '!@tc96/config', '!@tc96/*/contract/query'],
  allowTypeImports: true,
  message:
    'The admin reads the domain through the api (Eden): at runtime import only @tc96/<name>/contract/query; the rest is import type.',
}

export default defineConfig({
  fmt: {
    singleQuote: true,
    semi: false,
    printWidth: 120,
    ignorePatterns: ['**/*.md', '**/*.json', '**/*.yml', '**/drizzle/**', '**/routeTree.gen.ts'],
  },
  lint: {
    ignorePatterns: [
      '**/drizzle/**',
      '**/routeTree.gen.ts',
      '**/.astro/**',
      '**/dist/**',
      '**/.output/**',
      '**/.tanstack/**',
    ],
    jsPlugins: [{ name: 'vite-plus', specifier: 'vite-plus/oxlint-plugin' }],
    rules: { 'vite-plus/prefer-vite-plus-imports': 'error' },
    options: { typeAware: true, typeCheck: true },
    // The dependency goes apps → packages/core → packages/infra, never the other way. A later override replaces an
    // earlier one's `no-restricted-imports` for the files both match, so each one lists every pattern its files need.
    overrides: [
      { files: ['packages/**'], rules: restrict(apps) },
      { files: ['packages/infra/**'], rules: restrict(apps, infraNeverCore) },
      { files: crossCuttingFiles, rules: restrict(apps, crossCuttingNeverDomain) },
      // The schemas a browser bundle imports: built on no table (apps/admin/test/build.test.ts).
      { files: ['packages/core/*/src/contract/query.ts'], rules: restrict(apps, queryOnlyZod) },
      {
        files: crossCuttingFiles.map((glob) => glob.replace('/**', '/src/contract/query.ts')),
        // The negation in `queryOnlyZod` would let a domain's contract/query through, so it is banned again after it.
        rules: restrict(
          apps,
          { ...queryOnlyZod, group: [...queryOnlyZod.group, ...domainQuery] },
          crossCuttingNeverDomain,
        ),
      },
      // The admin reads the domain through the api, never the database.
      { files: ['apps/admin/**'], rules: restrict(adminValueImports) },
    ],
  },
})
