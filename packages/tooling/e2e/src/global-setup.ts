import { users } from '@tc96/database/schemas'
import { SQL } from 'bun'
import { count } from 'drizzle-orm'
import { join } from 'node:path'
import { E2eDatabaseRefusal } from './database-guard'
import { clusterUrlOf, migrateDatabase, openE2eDatabase, recreateDatabase } from './e2e-database'
import { childProcessEnv, readE2eEnv } from './env'
import { resetMailbox } from './mailbox'

const REPOSITORY_ROOT = join(import.meta.dirname, '..', '..', '..', '..')

/** Opens a Bun SQL client on `url`, hands it to `run` and closes it. */
const withClient = async (url: string, run: (client: SQL) => Promise<void>) => {
  const client = new SQL(url)
  try {
    await run(client)
  } finally {
    await client.close()
  }
}

/**
 * The repository's own migrations, through drizzle-kit (`db:migrate` of `@tc96/database`), as the owner. The child
 * gets the env with `PGDATABASE` and `PGOPTIONS` blanked, so neither its shell nor the database package's `.env`
 * points it elsewhere.
 */
const runDbMigrate = async (ownerUrl: string) => {
  const migration = Bun.spawn(['bun', 'run', '--filter', '@tc96/database', 'db:migrate'], {
    cwd: REPOSITORY_ROOT,
    env: { ...childProcessEnv(), DATABASE_URL: ownerUrl },
    stdout: 'inherit',
    stderr: 'inherit',
  })
  return migration.exited
}

/**
 * Before the projects run (Playwright starts the web servers first: the api opens no connection until a request
 * needs one): the e2e database is recreated and migrated, and the api's role reaches it. Needs Postgres from
 * `docker compose up -d --wait db`.
 */
export default async function globalSetup() {
  const env = readE2eEnv()
  const name = env.databaseName
  await withClient(clusterUrlOf(env.E2E_OWNER_URL), (cluster) => recreateDatabase(cluster, name))
  await withClient(env.E2E_OWNER_URL, (owner) => migrateDatabase(owner, name, () => runDbMigrate(env.E2E_OWNER_URL)))
  // The api's mail outbox starts empty with the database: no link of a previous run is read for a new account.
  resetMailbox()

  // The api's role must reach the tables: `tc96_api` comes from the compose's init-roles.sql, the grants to
  // `tc96_app` from the migration 0003_app_role.
  const cannotRead = (error: unknown) => {
    if (error instanceof E2eDatabaseRefusal) throw error
    throw new Error(
      'e2e global setup: E2E_DATABASE_URL cannot read `users`. Is `tc96_api` created (packages/infra/database/docker/init-roles.sql) and the migration 0003_app_role applied?',
      { cause: error },
    )
  }
  const api = await openE2eDatabase(env.E2E_DATABASE_URL, name).catch(cannotRead)
  try {
    await api.select({ total: count() }).from(users).catch(cannotRead)
  } finally {
    await api.$client.close()
  }
}
