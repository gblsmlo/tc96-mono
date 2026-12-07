import { defineConfig, devices } from '@playwright/test'
import { readE2eEnv } from './src/env'
import { SESSION_FILE } from './src/session-user'
import { webServers } from './src/web-servers'

// Run with `bun --bun playwright test` (the `e2e` script): without `--bun`, the CLI runs on Node.js. The wiring lives
// in `src/`, where @tc96/boundaries checks the imports; this file only assembles it.
const env = readE2eEnv()

export default defineConfig({
  // One folder per capability, `src/<capability>/` (ADR-0013); the setup and teardown sit at the root of `src/`.
  testDir: 'src',
  // `*.e2e.ts`, never `*.spec.ts` nor `*.test.ts`: `bun test` collects those (test/collect.test.ts proves it skips these).
  testMatch: /.*\.e2e\.ts$/,
  outputDir: 'test-results',
  globalSetup: './src/global-setup.ts',
  // One worker: the specs share one database and one saved session.
  workers: 1,
  fullyParallel: false,
  forbidOnly: env.isCI,
  retries: 0,
  // Never served at the end, not even on a local failure: open it with `bunx playwright show-report`.
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: env.webUrl,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    // Signs the session user in once and saves `.auth/user.json`; its teardown removes that user after every project.
    {
      name: 'setup',
      testMatch: /auth\.setup\.e2e\.ts$/,
      teardown: 'teardown',
      use: { ...devices['Desktop Chrome'] },
    },
    { name: 'teardown', testMatch: /auth\.teardown\.e2e\.ts$/, use: { ...devices['Desktop Chrome'] } },
    {
      name: 'chromium',
      testIgnore: /auth\.(setup|teardown)\.e2e\.ts$/,
      dependencies: ['setup'],
      use: { ...devices['Desktop Chrome'], storageState: SESSION_FILE },
    },
  ],
  webServer: webServers(env),
})
