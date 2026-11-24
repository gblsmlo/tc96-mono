import { createEnv } from '@tc96/env'
import { z } from 'zod'

/**
 * A database is an e2e one when `e2e` is a segment of its name (`tc96_e2e`, `tc96_e2e_local`): the global setup drops
 * and recreates it on every run, so the dev database (`tc96`, the one of `packages/infra/database/.env.example`) and
 * any other one are refused before anything opens. Lowercase letters, digits and `_` only, since the setup names it in
 * SQL, and at most 63 of them: Postgres truncates a longer identifier, quoted or not, so `"<63 chars>_e2e"` would
 * drop the database named by its first 63 characters.
 */
const E2E_DATABASE_NAME = /^(?=[a-z0-9_]{1,63}$)(.*_)?e2e(_.*)?$/

/** Whether `name` is an e2e database name: the rule of the URLs, and of what `current_database()` answers. */
export const isE2eDatabaseName = (name: string) => E2E_DATABASE_NAME.test(name)

const SCHEMES = new Set(['postgres:', 'postgresql:'])

/**
 * The only query parameter a URL may carry, with the values libpq defines. The drivers read the database from the
 * query too (postgres.js copies an unknown parameter into the startup message, so `?database=tc96` replaces the path;
 * Bun SQL reads `?dbname=` and appends `?database=` after its own key, and Postgres keeps the last one), so any other
 * one could reach the dev database behind an e2e path.
 */
const SSL_MODES = new Set(['disable', 'allow', 'prefer', 'require', 'verify-ca', 'verify-full'])

/** The URL as written, split by hand: what a driver that does not parse like WHATWG `URL` would read. */
const RAW_URL = /^[^:]+:\/\/([^/?#]*)([^?#]*)/

/** The database name of a Postgres URL: its path without the leading slash, never decoded (no `%` passes the check). */
export const databaseNameOf = (url: string) => new URL(url).pathname.slice(1)

/**
 * What makes a URL unsafe for a run that drops its database, or `[]`. The guard (Bun SQL) and the migration
 * (drizzle-kit, through postgres.js) parse a URL differently, so only a shape both read the same way passes: no
 * percent-encoding in the path (postgres.js does not decode it), one `@` at most and no `,` in the authority (either
 * makes postgres.js connect to another host than the one checked here), and the raw path equal to the parsed one.
 */
export const databaseUrlProblems = (url: string): string[] => {
  const [, authority = '', rawPath = ''] = RAW_URL.exec(url) ?? []
  const problems: string[] = []
  if (authority.split('@').length > 2) problems.push('takes one `@` at most (encode one in the password as `%40`)')
  if (authority.includes(',')) problems.push('takes one host (no `,` in the authority)')
  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    return [...problems, 'is not a URL']
  }
  if (!SCHEMES.has(parsed.protocol)) problems.push('takes the scheme `postgres:` or `postgresql:` only')
  if (rawPath.includes('%') || rawPath !== parsed.pathname) problems.push('takes a plain path, with no `%` nor `..`')
  else if (!isE2eDatabaseName(databaseNameOf(url))) {
    problems.push(
      'must point at an e2e database (`e2e` as a segment of its name, at most 63 characters, as `tc96_e2e`), never at the dev `tc96`',
    )
  }
  for (const [key, value] of parsed.searchParams) {
    if (key !== 'sslmode') {
      problems.push('takes no query parameter but `sslmode` (a driver reads `database` or `dbname` from the query)')
    } else if (!SSL_MODES.has(value)) problems.push(`takes an sslmode of ${[...SSL_MODES].join(', ')}`)
  }
  if (parsed.hash !== '') problems.push('takes no fragment')
  return problems
}

/** `host:port` of a Postgres URL, with Postgres's default port when the URL names none. IPv6 hosts are not supported. */
const serverOf = (url: string) => {
  const { hostname, port } = new URL(url)
  return `${hostname}:${port || '5432'}`
}

const e2eDatabaseUrl = z.url().superRefine((url, context) => {
  for (const message of databaseUrlProblems(url)) context.addIssue({ code: 'custom', message })
})

/**
 * The libpq variables a driver reads over the URL: Bun SQL 1.4.4 takes `PGDATABASE` over the URL's path, and both
 * drivers send `PGOPTIONS` in the startup message. The runner refuses them, and blanks them for every process it
 * starts (blank, not removed: an app's own `.env` does not overwrite a variable that is already set).
 */
export const OVERRIDING_PG_VARIABLES = ['PGDATABASE', 'PGOPTIONS'] as const

/** `PGDATABASE` and `PGOPTIONS` set to empty: what every process the runner starts receives. */
export const blankPgVariables = (): Record<string, string> =>
  Object.fromEntries(OVERRIDING_PG_VARIABLES.map((key) => [key, '']))

/** The env for a child process: `source` with the variables of `OVERRIDING_PG_VARIABLES` blanked. */
export const childProcessEnv = (source: Record<string, string | undefined> = process.env) => ({
  ...source,
  ...blankPgVariables(),
})

const port = (fallback: number) => z.coerce.number().int().positive().default(fallback)

const e2eEnvShape = {
  /** The api's connection: `tc96_api`, not the owner, so the RLS applies as in production. */
  E2E_DATABASE_URL: e2eDatabaseUrl,
  /** The owner's connection, to the same server and database: drops, creates and migrates it. */
  E2E_OWNER_URL: e2eDatabaseUrl,
  /** The api's Better Auth secret during the run: at least 32 characters, never a real one. */
  E2E_BETTER_AUTH_SECRET: z.string().min(32),
  E2E_WEB_PORT: port(3200),
  E2E_API_PORT: port(3201),
  E2E_ADMIN_PORT: port(3202),
  /** Set by the CI providers: no reused server, `test.only` refused. `false`, `0` or empty mean not CI. */
  CI: z.string().optional(),
}

const isCiValue = (value: string | undefined) =>
  value !== undefined && !['', '0', 'false'].includes(value.trim().toLowerCase())

/**
 * The runner's env, from `packages/tooling/e2e/.env` (Bun loads it from the cwd), validated once: both URLs must name
 * the same e2e database on the same server. `source` defaults to `process.env`; the tests pass a plain object.
 */
export const readE2eEnv = (source: Record<string, string | undefined> = process.env) => {
  const overriding = OVERRIDING_PG_VARIABLES.filter((key) => source[key])
  if (overriding.length > 0) {
    throw new Error(
      `Invalid environment: unset ${overriding.join(' and ')} (a driver reads it over the URL, so the run could reach another database than E2E_*_URL names)`,
    )
  }
  const env = createEnv(e2eEnvShape, source)
  if (databaseNameOf(env.E2E_DATABASE_URL) !== databaseNameOf(env.E2E_OWNER_URL)) {
    throw new Error('Invalid environment: E2E_DATABASE_URL and E2E_OWNER_URL must name the same database')
  }
  if (serverOf(env.E2E_DATABASE_URL) !== serverOf(env.E2E_OWNER_URL)) {
    throw new Error('Invalid environment: E2E_DATABASE_URL and E2E_OWNER_URL must name the same host and port')
  }
  const host = (port: number) => `http://localhost:${port}`
  return {
    ...env,
    databaseName: databaseNameOf(env.E2E_OWNER_URL),
    isCI: isCiValue(env.CI),
    webUrl: host(env.E2E_WEB_PORT),
    apiUrl: host(env.E2E_API_PORT),
    adminUrl: host(env.E2E_ADMIN_PORT),
    // The admin's return-to cookie in the suite: fixed, and unlike any project's, so a dev cookie never answers.
    returnToCookie: 'e2e_return_to',
  }
}

export type E2eEnv = ReturnType<typeof readE2eEnv>
