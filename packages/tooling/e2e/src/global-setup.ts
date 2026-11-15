import { createDb } from '@tc96/database'
import { users } from '@tc96/database/schemas'
import { SQL } from 'bun'
import { count, sql } from 'drizzle-orm'
import { join } from 'node:path'
import { databaseNameOf, readE2eEnv } from './env'

const REPOSITORY_ROOT = join(import.meta.dirname, '..', '..', '..', '..')

/** Creates the e2e database on first use, from the owner's connection to the cluster's `postgres` database. */
const createDatabaseIfMissing = async (ownerUrl: string) => {
  const name = databaseNameOf(ownerUrl)
  const server = new URL(ownerUrl)
  server.pathname = '/postgres'
  const cluster = new SQL(server.href)
  try {
    const [existing] = await cluster`select 1 from pg_database where datname = ${name}`
    // The name passed the env's check (lowercase letters, digits and `_`), so quoting it is enough.
    if (!existing) await cluster.unsafe(`create database "${name}"`)
  } finally {
    await cluster.close()
  }
}

/** The repository's own migrations (`db:migrate` of `@tc96/database`), as the owner, on the e2e database. */
const migrate = async (ownerUrl: string) => {
  const migration = Bun.spawn(['bun', 'run', '--filter', '@tc96/database', 'db:migrate'], {
    cwd: REPOSITORY_ROOT,
    env: { ...process.env, DATABASE_URL: ownerUrl },
    stdout: 'inherit',
    stderr: 'inherit',
  })
  if ((await migration.exited) !== 0) throw new Error('e2e global setup: `db:migrate` failed on the e2e database')
}

/**
 * Before the projects run (Playwright starts the web servers first: the api opens no connection until a request
 * needs one): the e2e database exists, is migrated and has no users left from an earlier run. Needs Postgres from
 * `docker compose up -d --wait db`.
 */
export default async function globalSetup() {
  const env = readE2eEnv()
  await createDatabaseIfMissing(env.E2E_OWNER_URL)
  await migrate(env.E2E_OWNER_URL)

  const owner = createDb(env.E2E_OWNER_URL)
  try {
    // Sessions, accounts and memberships reference users: they go with them.
    await owner.execute(sql`truncate table ${users} restart identity cascade`)
  } finally {
    await owner.$client.close()
  }

  // The api's role must reach the tables: `tc96_api` comes from the compose's init-roles.sql, the grants to
  // `tc96_app` from the migration 0003_app_role.
  const api = createDb(env.E2E_DATABASE_URL)
  try {
    await api.select({ total: count() }).from(users)
  } catch (error) {
    throw new Error(
      'e2e global setup: E2E_DATABASE_URL cannot read `users`. Is `tc96_api` created (packages/infra/database/docker/init-roles.sql) and the migration 0003_app_role applied?',
      { cause: error },
    )
  } finally {
    await api.$client.close()
  }
}
