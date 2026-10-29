import { SQL } from 'bun'
import { drizzle } from 'drizzle-orm/bun-sql'
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core'
import * as schema from '../schemas'

export type Schema = typeof schema

// Any driver (Bun SQL, PGlite) or a transaction opened on one.
export type Database = PgDatabase<PgQueryResultHKT, Schema>

// Called once by an app's composition root, with the URL from its env.
export const createDb = (url: string) => drizzle({ client: new SQL(url), schema, casing: 'snake_case' })
