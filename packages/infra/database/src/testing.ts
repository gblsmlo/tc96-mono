import { PGlite } from '@electric-sql/pglite'
import { SQL } from 'bun'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate as migrateBunSql } from 'drizzle-orm/bun-sql/migrator'
import { migrate } from 'drizzle-orm/pglite/migrator'
import { createDb } from './clients/postgres'
import * as schema from './schemas'

const migrationsFolder = `${import.meta.dir}/../drizzle`

// PGlite built from the migrations, so a test runs the same SQL the deploy runs.
export async function createTestDb() {
  const db = drizzle({ client: new PGlite(), schema, casing: 'snake_case' })
  await migrate(db, { migrationsFolder })
  return db
}

// A real PostgreSQL through Bun SQL, the driver the api runs on, for what PGlite cannot show (the
// shape of a driver's errors). `url` names a server the test may create databases on; the database
// is new, built from the migrations, and `drop()` removes it.
export async function createPostgresTestDb(url: string) {
  const name = `tc96_test_${crypto.randomUUID().replaceAll('-', '')}`
  const server = new SQL(url)
  await server.unsafe(`create database ${name}`)
  const target = new URL(url)
  target.pathname = `/${name}`
  const db = createDb(target.toString())
  await migrateBunSql(db, { migrationsFolder })
  const drop = async () => {
    await db.$client.close()
    await server.unsafe(`drop database ${name} with (force)`)
    await server.close()
  }
  return { db, drop }
}
