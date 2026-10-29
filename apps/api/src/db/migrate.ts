import { migratePostgres } from '@tc96/database'
import { env } from '../env'

// `db:generate` writes SQL into ./drizzle, this applies what is pending — DRZ-MIG-02.
await migratePostgres(env.DATABASE_URL, `${import.meta.dir}/../../drizzle`) // not cwd-relative — MONO-08
console.log('migrations applied')
