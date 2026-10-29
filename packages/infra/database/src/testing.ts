import { PGlite } from '@electric-sql/pglite'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate } from 'drizzle-orm/pglite/migrator'
import * as schema from './schemas'

// PGlite built from the migrations, so a test runs the same SQL the deploy runs.
export async function createTestDb() {
  const db = drizzle({ client: new PGlite(), schema, casing: 'snake_case' })
  await migrate(db, { migrationsFolder: `${import.meta.dir}/../drizzle` })
  return db
}
