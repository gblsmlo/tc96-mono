import { createDb } from '@tc96/database'
import { users } from '@tc96/database/schemas'
import { SQL } from 'bun'
import { count } from 'drizzle-orm'
import { join } from 'node:path'
import { assertE2eDatabase } from './database-guard'
import { isE2eDatabaseName, readE2eEnv } from './env'

const REPOSITORY_ROOT = join(import.meta.dirname, '..', '..', '..', '..')

/**
 * Drops the e2e database (`with (force)` closes the connections left open, a reused api's included) and creates it
 * empty, from the owner's connection to the cluster's `postgres` database. A run never inherits rows (users,
 * organizations, verifications) nor a stale schema, such as one whose last recorded migration is newer than the
 * repository's, which the migrator would skip without a word.
 */
const recreateDatabase = async (ownerUrl: string, name: string) => {
  // Checked again right before the drop: the name passed the env's check (lowercase letters, digits and `_`, with an
  // `e2e` segment), so quoting it is enough.
  if (!isE2eDatabaseName(name)) throw new Error(`e2e global setup: "${name}" is not an e2e database; refusing`)
  const server = new URL(ownerUrl)
  server.pathname = '/postgres'
  const cluster = new SQL(server.href)
  try {
    await cluster.unsafe(`drop database if exists "${name}" with (force)`)
    await cluster.unsafe(`create database "${name}"`)
  } finally {
    await cluster.close()
  }
}

/** The repository's own migrations (`db:migrate` of `@tc96/database`), as the owner, on the e2e database. */
const migrate = async (ownerUrl: string, name: string) => {
  const owner = new SQL(ownerUrl)
  try {
    await assertE2eDatabase(owner, name)
  } finally {
    await owner.close()
  }
  const migration = Bun.spawn(['bun', 'run', '--filter', '@tc96/database', 'db:migrate'], {
    cwd: REPOSITORY_ROOT,
    env: { ...process.env, DATABASE_URL: ownerUrl },
    stdout: 'inherit',
    stderr: 'inherit',
  })
  if ((await migration.exited) !== 0) {
    throw new Error(
      `e2e global setup: \`db:migrate\` failed on "${name}", which this setup had just recreated empty. If the drop ` +
        `itself failed, drop it by hand: docker compose exec -T db dropdb -U postgres --if-exists --force ${name}`,
    )
  }
}

/**
 * Before the projects run (Playwright starts the web servers first: the api opens no connection until a request
 * needs one): the e2e database is recreated and migrated, and the api's role reaches it. Needs Postgres from
 * `docker compose up -d --wait db`.
 */
export default async function globalSetup() {
  const env = readE2eEnv()
  await recreateDatabase(env.E2E_OWNER_URL, env.databaseName)
  await migrate(env.E2E_OWNER_URL, env.databaseName)

  // The api's role must reach the tables: `tc96_api` comes from the compose's init-roles.sql, the grants to
  // `tc96_app` from the migration 0003_app_role.
  const api = createDb(env.E2E_DATABASE_URL)
  try {
    await api
      .select({ total: count() })
      .from(users)
      .catch((error: unknown) => {
        throw new Error(
          'e2e global setup: E2E_DATABASE_URL cannot read `users`. Is `tc96_api` created (packages/infra/database/docker/init-roles.sql) and the migration 0003_app_role applied?',
          { cause: error },
        )
      })
    await assertE2eDatabase(api.$client, env.databaseName)
  } finally {
    await api.$client.close()
  }
}
