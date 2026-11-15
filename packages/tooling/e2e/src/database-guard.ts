import type { SQL } from 'bun'
import { isE2eDatabaseName } from './env'

/**
 * The second line behind the env's URL check: asks the server which database the connection really reached and
 * throws unless it is `expected` and an e2e name. Every connection that deletes, drops or migrates calls it first.
 */
export const assertE2eDatabase = async (client: SQL, expected: string) => {
  const [row] = await client`select current_database() as name`
  const name = String(row?.name)
  if (name !== expected || !isE2eDatabaseName(name)) {
    throw new Error(`e2e: the connection reached the database "${name}", not the e2e database "${expected}"; refusing`)
  }
}
