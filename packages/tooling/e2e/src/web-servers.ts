import type { PlaywrightTestConfig } from '@playwright/test'
import { join } from 'node:path'
import type { E2eEnv } from './env'

type WebServer = Extract<NonNullable<PlaywrightTestConfig['webServer']>, readonly unknown[]>[number]

const REPOSITORY_ROOT = join(import.meta.dirname, '..', '..', '..', '..')

/**
 * The three apps on the e2e ports, each with the env it reads, so a developer's `.env` and dev servers (3000, 3001,
 * 4000) stay out of the run. Outside CI an app already answering on its e2e port is reused. Readiness never needs
 * the database: the api on `/health`, the web on `/sign-in`, the admin on its port.
 *
 * - The api takes its port from `PORT`; `ADMIN_URL` is ignored by an api that does not read it (`createEnv` keeps
 *   only the keys of its shape) and trusted by one that does.
 * - The admin takes `-- --port`: `bun run --filter` passes it on and Vite keeps the last `--port`.
 * - The web runs `astro dev` from its folder: Astro turns a repeated `--port` into a list and falls back to 4321.
 *   `--ignore-lock` keeps it in the foreground when an AI agent runs it, and lets it start next to a running
 *   `bun run dev:web`.
 */
export const webServers = (env: E2eEnv): WebServer[] => {
  const common = { reuseExistingServer: !env.isCI, timeout: 120_000, stdout: 'ignore', stderr: 'pipe' } as const
  return [
    {
      ...common,
      name: 'api',
      command: "bun run --filter '@tc96/api' dev",
      cwd: REPOSITORY_ROOT,
      url: `${env.apiUrl}/health`,
      env: {
        NODE_ENV: 'test',
        LOG_LEVEL: 'warn',
        PORT: String(env.E2E_API_PORT),
        DATABASE_URL: env.E2E_DATABASE_URL,
        BETTER_AUTH_SECRET: env.E2E_BETTER_AUTH_SECRET,
        BETTER_AUTH_URL: env.apiUrl,
        WEB_URL: env.webUrl,
        ADMIN_URL: env.adminUrl,
      },
    },
    {
      ...common,
      name: 'web',
      command: `bun --bun astro dev --port ${env.E2E_WEB_PORT} --ignore-lock`,
      cwd: join(REPOSITORY_ROOT, 'apps', 'web'),
      url: `${env.webUrl}/sign-in`,
      env: { PUBLIC_API_URL: env.apiUrl, PUBLIC_ADMIN_URL: env.adminUrl },
    },
    {
      ...common,
      name: 'admin',
      command: `bun run --filter '@tc96/admin' dev -- --port ${env.E2E_ADMIN_PORT}`,
      cwd: REPOSITORY_ROOT,
      // Ready when it listens, not on a page: its pages read the api, and Playwright starts the servers before the
      // global setup creates the database, so a page answers 500 until then.
      port: env.E2E_ADMIN_PORT,
      env: { API_URL: env.apiUrl, WEB_URL: env.webUrl },
    },
  ]
}
