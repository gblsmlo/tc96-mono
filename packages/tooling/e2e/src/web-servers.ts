import type { PlaywrightTestConfig } from '@playwright/test'
import { join } from 'node:path'
import { blankPgVariables, type E2eEnv } from './env'
import { MAIL_OUTBOX_FILE } from './mailbox'

type WebServer = Extract<NonNullable<PlaywrightTestConfig['webServer']>, readonly unknown[]>[number]

const REPOSITORY_ROOT = join(import.meta.dirname, '..', '..', '..', '..')

/**
 * The three apps on the e2e ports, each with the env it reads, so a developer's `.env` and dev servers (3000, 3001,
 * 4000) stay out of the run. Outside CI an app already answering on its e2e port is reused. Readiness never needs
 * the database: the api on `/health`, the web on `/sign-in`, the admin on its port.
 *
 * - The api runs its own `dev` script and takes its port from `PORT`; `ADMIN_URL` puts the admin in its
 *   `trustedOrigins`. A reused api is not trusted blindly: the setup checks that its sign-up landed in the e2e database.
 *   `NODE_ENV=test` gives it the development log mailer, and `MAIL_OUTBOX_FILE` makes that mailer append each link
 *   to the file the `mailbox` helpers read (AUTH-03): the verification and reset links, and the invitations.
 * - The admin runs its own `dev` script with `-- --port`: `bun run --filter` passes it on and Vite keeps the last
 *   `--port`. It reads `API_URL`, `WEB_URL`, `ADMIN_URL` (its public origin, where the sign-in comes back) and
 *   `RETURN_TO_COOKIE_NAME`.
 * - The web does not: see its entry.
 */
export const webServers = (env: E2eEnv): WebServer[] => {
  const common = { reuseExistingServer: !env.isCI, timeout: 120_000, stdout: 'ignore', stderr: 'pipe' } as const
  // Playwright passes its own env on; blanking these also keeps an app's `.env` from setting them (Bun does not
  // overwrite a variable that is already set), so no driver in an app reads a database over its URL.
  const blankPg = blankPgVariables()
  return [
    {
      ...common,
      name: 'api',
      command: "bun run --filter '@tc96/api' dev",
      cwd: REPOSITORY_ROOT,
      url: `${env.apiUrl}/health`,
      env: {
        ...blankPg,
        NODE_ENV: 'test',
        LOG_LEVEL: 'warn',
        PORT: String(env.E2E_API_PORT),
        DATABASE_URL: env.E2E_DATABASE_URL,
        BETTER_AUTH_SECRET: env.E2E_BETTER_AUTH_SECRET,
        BETTER_AUTH_URL: env.apiUrl,
        WEB_URL: env.webUrl,
        ADMIN_URL: env.adminUrl,
        MAIL_OUTBOX_FILE,
      },
    },
    {
      ...common,
      name: 'web',
      // This duplicates the `dev` script of apps/web (`bun --bun astro dev --port 3000`) with another port, because
      // the script's port cannot be overridden: `bun run --filter … dev -- --port 3200` reaches Astro as
      // `--port 3000 --port 3200`, which Astro reads as a list and silently replaces with its default 4321. Keep the
      // two in step. `--ignore-lock` keeps it in the foreground when an AI agent runs it (Astro 7 backgrounds itself
      // then), and lets it start next to a running `bun run dev:web`, whose lock file would refuse it.
      command: `bun --bun astro dev --port ${env.E2E_WEB_PORT} --ignore-lock`,
      cwd: join(REPOSITORY_ROOT, 'apps', 'web'),
      url: `${env.webUrl}/sign-in`,
      env: { ...blankPg, PUBLIC_API_URL: env.apiUrl, PUBLIC_ADMIN_URL: env.adminUrl },
    },
    {
      ...common,
      name: 'admin',
      command: `bun run --filter '@tc96/admin' dev -- --port ${env.E2E_ADMIN_PORT}`,
      cwd: REPOSITORY_ROOT,
      // Ready when it listens, not on a page: its pages read the api, and Playwright starts the servers before the
      // global setup recreates the database.
      port: env.E2E_ADMIN_PORT,
      env: {
        ...blankPg,
        API_URL: env.apiUrl,
        WEB_URL: env.webUrl,
        ADMIN_URL: env.adminUrl,
        RETURN_TO_COOKIE_NAME: env.returnToCookie,
      },
    },
  ]
}
