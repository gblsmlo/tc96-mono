import { createEnv, databaseEnv, logEnv } from '@tc96/env'
import { reset } from 'drizzle-seed'
import { createDb } from '../clients/postgres'
import * as schema from '../schemas'
import { seedUsers } from './users'

// Empties every table, then seeds. NODE_ENV defaults to production, so an unset shell is refused.
const env = createEnv({ ...databaseEnv, NODE_ENV: logEnv.NODE_ENV })
if (env.NODE_ENV === 'production') throw new Error('db:seed empties the database: set NODE_ENV=development to run it.')

const db = createDb(env.DATABASE_URL)
await reset(db, schema)
await seedUsers(db)
await db.$client.close()
console.log('seed applied')
