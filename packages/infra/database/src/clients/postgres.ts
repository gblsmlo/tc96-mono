import { SQL } from 'bun'
import { drizzle } from 'drizzle-orm/bun-sql'
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core'
import * as schema from '../schemas'

export type Schema = typeof schema

// Any driver (Bun SQL, PGlite) or a transaction opened on one.
export type Database = PgDatabase<PgQueryResultHKT, Schema>

// Called once by an app's composition root, with the URL from its env. `prepare: false`: Bun SQL's prepared statements
// hang under concurrent transactions on one pool (a bind for another connection's statement, `bind message supplies 1
// parameters, but prepared statement requires 3`, and the connections stay idle in transaction holding their locks),
// so every statement goes through the unnamed statement instead.
export const createDb = (url: string) =>
  drizzle({ client: new SQL(url, { prepare: false }), schema, casing: 'snake_case' })
