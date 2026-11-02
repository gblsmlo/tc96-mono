import { defineConfig } from '@playwright/test'
import { ADMIN_URL, API_URL, AUTH_COOKIE_DOMAIN, DATABASE_URL, SECRET, WEB_URL } from './env'

// ADR-0008: `bun run test:e2e` only. The journeys are `*.journey.ts`, which `bun test` never discovers, and the
// folder is outside every workspace. Database, migrations and seed come from `prepare.ts`; the three servers start here.
const root = new URL('..', import.meta.url).pathname
const server = (name: string, dir: string, port: number, env: Record<string, string>, flags = '') => ({
  name,
  command: `bun run dev ${flags}`.trim(),
  cwd: `${root}${dir}`,
  port,
  reuseExistingServer: false,
  timeout: 120_000,
  env: { ...env, NODE_ENV: 'development' },
})

export default defineConfig({
  testDir: '.',
  testMatch: '*.journey.ts',
  // The journeys share one seeded database and sign in as the same owner: one worker, in order.
  workers: 1,
  fullyParallel: false,
  retries: 0,
  forbidOnly: true,
  reporter: [['list']],
  use: { baseURL: WEB_URL, trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
  webServer: [
    server('api', 'apps/api', 3000, {
      DATABASE_URL,
      PORT: '3000',
      BETTER_AUTH_SECRET: SECRET,
      BETTER_AUTH_URL: API_URL,
      WEB_URL,
      ADMIN_URL,
      AUTH_COOKIE_DOMAIN,
      LOG_LEVEL: 'silent',
    }),
    server('admin', 'apps/admin', 4000, { API_URL, WEB_URL }),
    // `astro dev` puts itself in the background when it detects an agent, and the command exits;
    // `--ignore-lock` keeps it in the foreground.
    server('web', 'apps/web', 5000, { PUBLIC_API_URL: API_URL, PUBLIC_ADMIN_URL: ADMIN_URL }, '--ignore-lock'),
  ],
})
