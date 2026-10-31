import { createTestDb } from '@tc96/database/testing'
import { sql } from 'drizzle-orm'

// Building a PGlite from the migrations costs about 1.5 s, which dominated this package's suite. Files run one
// after the other in one process, so they share one database and each test starts from emptied tables.
let shared: ReturnType<typeof createTestDb> | undefined

export async function freshDb() {
  shared ??= createTestDb()
  const db = await shared
  const { rows } = await db.execute<{ tablename: string }>(
    sql`select tablename from pg_tables where schemaname = 'public'`,
  )
  const tables = rows.map(({ tablename }) => `"${tablename}"`).join(', ')
  if (tables) await db.execute(sql.raw(`truncate table ${tables} restart identity cascade`))
  return db
}
