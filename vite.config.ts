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
        files: ['packages/ui/**', 'packages/utils/**'],
        rules: { 'no-restricted-imports': ['error', { patterns: [apps] }] },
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
                {
                  group: [
                    '@tc96/core-server',
                    '@tc96/core-server/**',
                    '@tc96/core-auth-config',
                    '@tc96/core-auth-config/**',
                    '@tc96/core-auth-api',
                    '@tc96/core-auth-api/**',
                  ],
                  message:
                    'packages/infra may use only @tc96/core-auth-schemas/tables, the drizzle-only library of the auth family: never the server facade @tc96/core-server nor its members.',
                },
              ],
            },
          ],
        },
      },
    ],
  },
})
