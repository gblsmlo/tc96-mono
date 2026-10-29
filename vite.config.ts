import { defineConfig } from 'vite-plus'

const apps = {
  group: ['@tc96/api', '@tc96/api/**', '@tc96/admin', '@tc96/admin/**', '**/apps/**'],
  message: 'packages/ never imports apps/ (MONO-02): the dependency goes apps → core → infra.',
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
    // The dependency goes apps → packages/core → packages/infra, never the other way.
    overrides: [
      {
        files: ['packages/core/**'],
        rules: { 'no-restricted-imports': ['error', { patterns: [apps] }] },
      },
      {
        // The schemas a browser bundle imports: built on no table (apps/admin/test/build.test.ts).
        files: ['packages/core/*/src/contract/query.ts'],
        rules: {
          'no-restricted-imports': [
            'error',
            {
              patterns: [
                apps,
                {
                  group: ['@tc96/database', '@tc96/database/**', './user'],
                  message: 'contract/query.ts reaches the browser: it builds on no table.',
                },
              ],
            },
          ],
        },
      },
      {
        // The admin reads users through the api, never the database: only the contract crosses, and
        // at runtime only `contract/query`, which carries no table to the browser.
        files: ['apps/admin/**'],
        rules: {
          'no-restricted-imports': [
            'error',
            {
              patterns: [
                {
                  group: ['@tc96/database', '@tc96/database/**', '@tc96/users'],
                  message: 'The admin reads users through the api (Eden), not the repository or the database.',
                },
                {
                  group: ['@tc96/users/contract'],
                  allowTypeImports: true,
                  message:
                    'At runtime, import from @tc96/users/contract/query: the rest of the contract carries the table.',
                },
              ],
            },
          ],
        },
      },
      {
        files: ['packages/infra/**'],
        rules: {
          'no-restricted-imports': [
            'error',
            {
              patterns: [
                apps,
                {
                  group: ['@tc96/users', '@tc96/users/**', '**/core/**'],
                  message: 'packages/infra knows no domain: it never imports packages/core.',
                },
              ],
            },
          ],
        },
      },
    ],
  },
})
