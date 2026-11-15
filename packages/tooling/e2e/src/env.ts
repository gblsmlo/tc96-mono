import { createEnv } from '@tc96/env'
import { z } from 'zod'

/**
 * A database is an e2e one when `e2e` is a segment of its name (`tc96_e2e`, `tc96_e2e_local`): the global setup
 * truncates `users` there, so the dev database (`tc96`, the one of `packages/infra/database/.env.example`) and any
 * other one are refused before anything opens. Lowercase letters, digits and `_` only: the setup creates it by name.
 */
const E2E_DATABASE_NAME = /^(?=[a-z0-9_]+$)(.*_)?e2e(_.*)?$/

/** The database name of a Postgres URL: its path without the leading slash. */
export const databaseNameOf = (url: string) => decodeURIComponent(new URL(url).pathname.slice(1))

const e2eDatabaseUrl = z.url().refine((url) => E2E_DATABASE_NAME.test(databaseNameOf(url)), {
  message: 'must point at an e2e database (`e2e` as a segment of its name, as `tc96_e2e`), never at the dev `tc96`',
})

const port = (fallback: number) => z.coerce.number().int().positive().default(fallback)

const e2eEnvShape = {
  /** The api's connection: `tc96_api`, not the owner, so the RLS applies as in production. */
  E2E_DATABASE_URL: e2eDatabaseUrl,
  /** The owner's connection, to the same database: creates it, runs the migrations and truncates. */
  E2E_OWNER_URL: e2eDatabaseUrl,
  /** The api's Better Auth secret during the run: at least 32 characters, never a real one. */
  E2E_BETTER_AUTH_SECRET: z.string().min(32),
  E2E_WEB_PORT: port(3200),
  E2E_API_PORT: port(3201),
  E2E_ADMIN_PORT: port(3202),
  /** Set by the CI providers: no reused server, `test.only` refused. */
  CI: z.string().optional(),
}

/**
 * The runner's env, from `packages/tooling/e2e/.env` (Bun loads it from the cwd), validated once: both URLs must name
 * the same e2e database. `source` defaults to `process.env`; the tests pass a plain object.
 */
export const readE2eEnv = (source: Record<string, string | undefined> = process.env) => {
  const env = createEnv(e2eEnvShape, source)
  if (databaseNameOf(env.E2E_DATABASE_URL) !== databaseNameOf(env.E2E_OWNER_URL)) {
    throw new Error('Invalid environment: E2E_DATABASE_URL and E2E_OWNER_URL must name the same database')
  }
  const host = (port: number) => `http://localhost:${port}`
  return {
    ...env,
    isCI: Boolean(env.CI),
    webUrl: host(env.E2E_WEB_PORT),
    apiUrl: host(env.E2E_API_PORT),
    adminUrl: host(env.E2E_ADMIN_PORT),
  }
}

export type E2eEnv = ReturnType<typeof readE2eEnv>
