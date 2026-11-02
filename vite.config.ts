import { defineConfig } from 'vite-plus'

type Pattern = { group: string[]; message: string; allowTypeImports?: boolean; importNames?: string[] }

// The activity trail has one writer and one reader (ADR-0002 invariants): only @tc96/activity imports its table, so
// `recordActivity`'s guarded insert is the only way a row gets in. Every override below carries this pattern, except
// the one for @tc96/activity itself.
const noActivityTable: Pattern = {
  group: ['@tc96/database', '@tc96/database/schemas'],
  importNames: ['activityEvents', 'activityActorType', 'activityEventSelectSchema', 'activityEventInsertSchema'],
  message: 'Only @tc96/activity imports the activity table (ADR-0002): call recordActivity or listActivity.',
}

const rules = (patterns: Pattern[]) => ({ 'no-restricted-imports': ['error', { patterns }] as ['error', object] })
const restrict = (...patterns: Pattern[]) => rules([...patterns, noActivityTable])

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
const activityFiles = ['packages/core/activity/**']
const crossCuttingFiles = [
  ...activityFiles,
  'packages/core/tags/**',
  'packages/core/links/**',
  'packages/core/saved-views/**',
  'packages/core/documents/**',
]
const crossCuttingNeverDomain: Pattern = {
  group: ['@tc96/tasks', '@tc96/tasks/**', '@tc96/agenda', '@tc96/agenda/**', '@tc96/notes', '@tc96/notes/**'],
  message: 'A cross-cutting package (activity, tags, links, saved-views, documents) imports no domain package.',
}

// A package's `testing` entry (fixtures, test doubles such as a fast password hasher) is for test files only. Production
// code under `src/` never imports it; the package's own `src/testing.ts` is the one file exempt (see `srcOnly`).
const testingOnly: Pattern = {
  group: ['@tc96/*/testing', '@tc96/*/testing/**', '@tc96/*/testing.*', '**/testing', '**/testing.*'],
  message: 'A `testing` entry is for tests: production code under src/ never imports it.',
}
// The same files, narrowed to what runs in production. A later override replaces an earlier one's rule, so each of
// these lists the patterns of the override it narrows, plus `testingOnly`.
const srcOnly = (files: string[]) => files.map((glob) => glob.replace(/\/\*\*$/, '/**/src/**'))
const notTesting = ['**/src/testing.ts']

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
  group: [
    '@tc96/*',
    '@tc96/**',
    '!@tc96/api',
    '!@tc96/config',
    '!@tc96/env',
    '!@tc96/env/**',
    '!@tc96/patterns',
    '!@tc96/patterns/**',
    '!@tc96/ui',
    '!@tc96/ui/**',
    '!@tc96/utils',
    '!@tc96/utils/**',
    '!@tc96/elements',
    '!@tc96/elements/**',
    '!@tc96/helpers',
    '!@tc96/helpers/**',
    '!@tc96/*/contract/query',
  ],
  allowTypeImports: true,
  message:
    'The admin reads the domain through the api (Eden): at runtime import only @tc96/<name>/contract/query, the design system (@tc96/{patterns,ui,utils,elements,helpers}) and @tc96/env; the rest is import type.',
}

// The design system goes down only (ADR-0007 §4): patterns → elements → ui → utils. Each layer bans every layer above
// it, and `helpers` is React-free. A package imports itself by name (`@tc96/ui/button` inside `@tc96/ui`), so a
// layer never bans its own name.
const upward = (...layers: string[]): Pattern => ({
  group: layers.flatMap((layer) => [`@tc96/${layer}`, `@tc96/${layer}/**`]),
  message: 'Design-system imports go down only: patterns → elements → ui → utils (ADR-0007 §4).',
})
const noReact: Pattern = {
  group: [
    'react',
    'react/**',
    'react-dom',
    'react-dom/**',
    '@tc96/ui',
    '@tc96/ui/**',
    '@tc96/elements',
    '@tc96/elements/**',
    '@tc96/patterns',
    '@tc96/patterns/**',
  ],
  message: '@tc96/helpers is React-free: it imports no react, react-dom or React layer (ADR-0007 §4).',
}

export default defineConfig({
  fmt: {
    singleQuote: true,
    semi: false,
    printWidth: 120,
    ignorePatterns: [
      '**/*.md',
      '**/*.json',
      '**/*.yml',
      '**/drizzle/**',
      '**/routeTree.gen.ts',
      // The parttens registry's output (ADR-0007 §2): a reinstall shows only the registry's own changes.
      'packages/{patterns,elements,helpers}/src/**',
      // The COSS components the CLI writes into the ui layer (gap Q22); the layer's index.ts and styles stay formatted.
      'packages/ui/src/*.tsx',
      // The stylesheet the registry writes; `theme.css` and `index.css` beside it are hand-kept and stay formatted.
      'packages/ui/src/styles/globals.css',
    ],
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
      // The design system goes down only; generated code is linted too (ADR-0007 §4).
      { files: ['packages/utils/**'], rules: restrict(apps, upward('ui', 'elements', 'patterns')) },
      { files: ['packages/ui/**'], rules: restrict(apps, upward('elements', 'patterns')) },
      { files: ['packages/elements/**'], rules: restrict(apps, upward('patterns')) },
      { files: ['packages/helpers/**'], rules: restrict(apps, noReact) },
      // Registry output is never edited (ADR-0007 §1), so a type-aware warning it triggers is switched off here.
      {
        files: ['packages/patterns/src/**'],
        rules: { 'typescript/no-base-to-string': 'off', 'typescript/no-floating-promises': 'off' },
      },
      // Two registry-written COSS components trip a type-aware warning (ADR-0007 §1: a scoped config exception, never an
      // edit of the file). Every other file under `packages/ui/src` is linted with the full rule set.
      {
        files: ['packages/ui/src/command.tsx'],
        rules: { 'typescript/no-useless-default-assignment': 'off' },
      },
      // Hand-kept (HAND-KEPT.md): the oxlint rule misses the re-export of an imported type at the end of the file.
      { files: ['packages/ui/src/lib/composer-editor.ts'], rules: { 'no-unused-vars': 'off' } },
      {
        files: ['packages/ui/src/sidebar.tsx'],
        rules: { 'typescript/no-floating-promises': 'off' },
      },
      { files: crossCuttingFiles, rules: restrict(apps, crossCuttingNeverDomain) },
      // @tc96/activity is the one package that owns its table.
      { files: activityFiles, rules: rules([apps, crossCuttingNeverDomain]) },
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
      { files: ['apps/**'], rules: restrict() },
      // A namespace import (`import * as schema`) hands a drizzle adapter or a parity test every table without naming
      // one, and the rule cannot tell: these two are exempt, and the name scan in @tc96/activity's ownership test
      // still fails if either one names the activity table.
      {
        files: ['packages/core/auth/src/builder.ts', 'packages/core/shared/test/contracts.test.ts'],
        rules: rules([apps]),
      },
      // The admin reads the domain through the api, never the database.
      { files: ['apps/admin/**'], rules: restrict(adminValueImports) },
      // No `testing` entry in production code. Each override below repeats the patterns of the broader ones above for
      // the `src/` files it narrows, since an override's `no-restricted-imports` replaces the earlier one's.
      { files: ['apps/*/src/**'], rules: restrict(testingOnly) },
      { files: ['apps/admin/src/**'], rules: restrict(adminValueImports, testingOnly) },
      { files: srcOnly(['packages/**']), excludeFiles: notTesting, rules: restrict(apps, testingOnly) },
      {
        files: srcOnly(['packages/infra/**']),
        excludeFiles: notTesting,
        // `infraNeverCore` allows `@tc96/database/**` by negation, and a negation re-allows an import that another
        // pattern bans, so the testing entries are banned again inside that same group, after the negations.
        rules: restrict(apps, { ...infraNeverCore, group: [...infraNeverCore.group, ...testingOnly.group] }),
      },
      {
        files: srcOnly(['packages/utils/**']),
        rules: restrict(apps, upward('ui', 'elements', 'patterns'), testingOnly),
      },
      { files: srcOnly(['packages/ui/**']), rules: restrict(apps, upward('elements', 'patterns'), testingOnly) },
      { files: srcOnly(['packages/elements/**']), rules: restrict(apps, upward('patterns'), testingOnly) },
      { files: srcOnly(['packages/helpers/**']), rules: restrict(apps, noReact, testingOnly) },
      {
        files: srcOnly(crossCuttingFiles),
        excludeFiles: notTesting,
        rules: restrict(apps, crossCuttingNeverDomain, testingOnly),
      },
      // The two activity-table allowances again, now for the src/ overrides above, which replaced them: only
      // @tc96/activity names its table, and the builder's namespace import is exempt (see above). Both keep `testingOnly`.
      {
        files: srcOnly(activityFiles),
        excludeFiles: notTesting,
        rules: rules([apps, crossCuttingNeverDomain, testingOnly]),
      },
      { files: ['packages/core/auth/src/builder.ts'], rules: rules([apps, testingOnly]) },
      {
        files: ['packages/core/*/src/contract/query.ts'],
        rules: restrict(apps, queryOnlyZod, testingOnly),
      },
      {
        files: crossCuttingFiles.map((glob) => glob.replace('/**', '/src/contract/query.ts')),
        rules: restrict(
          apps,
          { ...queryOnlyZod, group: [...queryOnlyZod.group, ...domainQuery] },
          crossCuttingNeverDomain,
          testingOnly,
        ),
      },
    ],
  },
})
