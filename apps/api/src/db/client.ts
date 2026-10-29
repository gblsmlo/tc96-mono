import { connectPostgres, type Database as TypedDatabase } from '@tc96/database'
import { users } from '@tc96/users/schema'

/**
 * The tables this database holds. A new capability adds its table here and to drizzle.config.ts.
 */
const schema = { users }

export type Database = TypedDatabase<typeof schema>

export const createDb = (url: string) => connectPostgres(url, schema)
