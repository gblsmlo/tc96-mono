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
    ignorePatterns: ['**/*.md', '**/*.json', '**/*.yml', '**/drizzle/**', '**/routeTree.gen.ts', '**/.test-output/**'],
  },
  lint: {
    ignorePatterns: [
      '**/drizzle/**',
      '**/routeTree.gen.ts',
      '**/.astro/**',
      '**/dist/**',
      '**/.output/**',
      '**/.tanstack/**',
      '**/.test-output/**',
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
        files: ['packages/ui/**', 'packages/utils/**', 'packages/auth/**', 'packages/tooling/**'],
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
                    '@tc96/auth-config',
                    '@tc96/auth-config/**',
                    '@tc96/auth-api',
                    '@tc96/auth-api/**',
                    '@tc96/auth-actions',
                    '@tc96/auth-actions/**',
                    '@tc96/auth-hooks',
                    '@tc96/auth-hooks/**',
                    '@tc96/auth-forms',
                    '@tc96/auth-forms/**',
                  ],
                  message:
                    'packages/infra may use only @tc96/auth-schemas/tables, the drizzle-only entry of the auth family: never its sdk (@tc96/auth-config, @tc96/auth-api) nor its clients (@tc96/auth-actions, -hooks, -forms).',
                },
              ],
            },
          ],
        },
      },
    ],
  },
})
