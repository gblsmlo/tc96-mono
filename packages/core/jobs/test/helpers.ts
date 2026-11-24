import { type Database, withOrganization } from '@tc96/database'
import { jobs, organizations } from '@tc96/database/schemas'
import { APP_ROLE } from '@tc96/database/tenancy'
import { createTestDb, type TestDb } from '@tc96/database/testing'
import { eq, sql } from 'drizzle-orm'

/** A database running as the api role, so row-level security applies, with two organizations. */
export async function createQueueDb() {
  const db = await createTestDb()
  const [one, two] = await db
    .insert(organizations)
    .values([
      { name: 'one', slug: 'one' },
      { name: 'two', slug: 'two' },
    ])
    .returning({ id: organizations.id })
  if (!one || !two) throw new Error('setup: two organizations expected')
  await db.execute(sql.raw(`set role ${APP_ROLE}`))
  return { db, one: one.id, two: two.id }
}

// Fixtures that read or write across organizations run as the superuser, which row-level security does not bind.
export async function asAdmin<T>(db: TestDb, fn: (admin: TestDb) => Promise<T>) {
  await db.execute(sql.raw('reset role'))
  try {
    return await fn(db)
  } finally {
    await db.execute(sql.raw(`set role ${APP_ROLE}`))
  }
}

export const inOrganization = <T>(db: TestDb, organizationId: number, fn: (tx: Database) => Promise<T>) =>
  withOrganization(db, organizationId, fn)

export const rowOf = async (db: TestDb, id: number) => {
  const [row] = await asAdmin(db, (admin) => admin.select().from(jobs).where(eq(jobs.id, id)))
  if (!row) throw new Error(`no job ${id}`)
  return row
}

export const at = (iso: string) => new Date(iso)
export const plus = (date: Date, ms: number) => new Date(date.getTime() + ms)
export const MINUTE = 60_000
