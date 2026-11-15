import { createDb } from '@tc96/database'
import type { SQL } from 'bun'
import { assertE2eDatabase, E2eDatabaseRefusal } from './database-guard'
import { isE2eDatabaseName } from './env'

/** What to run by hand when the setup cannot drop or migrate the e2e database. */
export const dropByHand = (name: string) =>
  `drop it by hand and run again: docker compose exec -T db dropdb -U postgres --if-exists --force ${name}`

/** The owner's URL pointed at the cluster's `postgres` database, from where the e2e one is dropped and created. */
export const clusterUrlOf = (ownerUrl: string) => {
  const url = new URL(ownerUrl)
  url.pathname = '/postgres'
  return url.href
}

/**
 * Drops the e2e database (`with (force)` closes the connections left open, a reused api's included) and creates it
 * empty, on `cluster`, a connection to the cluster's `postgres` database. A run never inherits rows (users,
 * organizations, verifications) nor a stale schema, such as one whose last recorded migration is newer than the
 * repository's, which the migrator would skip without a word. The name is checked again right before the drop: it
 * passed the env's check (lowercase letters, digits and `_`, at most 63, with an `e2e` segment), so quoting is enough.
 */
export const recreateDatabase = async (cluster: SQL, name: string) => {
  if (!isE2eDatabaseName(name))
    throw new E2eDatabaseRefusal(`e2e: "${name}" is not an e2e database name; refusing to drop it`)
  try {
    await cluster.unsafe(`drop database if exists "${name}" with (force)`)
  } catch (error) {
    throw new Error(`e2e: could not drop "${name}"; ${dropByHand(name)}`, { cause: error })
  }
  await cluster.unsafe(`create database "${name}"`)
}

/**
 * Runs `migrate` (the repository's `db:migrate`, as the owner) once `owner`, a connection on the same URL, proves it
 * reached the e2e database. `migrate` answers the exit code of the process it ran.
 */
export const migrateDatabase = async (owner: SQL, name: string, migrate: () => Promise<number>) => {
  await assertE2eDatabase(owner, name)
  if ((await migrate()) !== 0) {
    throw new Error(
      `e2e: \`db:migrate\` failed on "${name}", which the setup had just recreated empty; ${dropByHand(name)}`,
    )
  }
}

/**
 * `createDb` on the e2e database, returned only once the server confirms which database the connection reached: no
 * spec deletes a row before that. Closes the connection when the check fails.
 */
export const openE2eDatabase = async (url: string, name: string, connect = createDb) => {
  const db = connect(url)
  try {
    await assertE2eDatabase(db.$client, name)
  } catch (error) {
    await db.$client.close()
    throw error
  }
  return db
}
