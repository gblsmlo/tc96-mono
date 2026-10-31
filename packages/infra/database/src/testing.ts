import { PGlite } from '@electric-sql/pglite'
import { SQL } from 'bun'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate as migrateBunSql } from 'drizzle-orm/bun-sql/migrator'
import { migrate } from 'drizzle-orm/pglite/migrator'
import { createDb, type Database } from './clients/postgres'
import * as schema from './schemas'
import { members, organizations, users } from './schemas'

const migrationsFolder = `${import.meta.dir}/../drizzle`

// PGlite built from the migrations, so a test runs the same SQL the deploy runs.
export async function createTestDb() {
  const db = drizzle({ client: new PGlite(), schema, casing: 'snake_case' })
  await migrate(db, { migrationsFolder })
  return db
}

export type WorkspaceFixture = {
  organizationId: number
  slug: string
  ownerId: number
  secondOwnerId: number
  adminId: number
  memberId: number
  archivedId: number
}

// Two workspaces, each with two owners, an admin, a member and an archived member, every one a user of its own:
// what a repository test of a tenant-scoped table needs to prove that A's scope never reaches B's rows.
export async function seedWorkspaces(db: Database): Promise<{ a: WorkspaceFixture; b: WorkspaceFixture }> {
  const seedOne = async (slug: string): Promise<WorkspaceFixture> => {
    const [organization] = await db
      .insert(organizations)
      .values({ name: `Workspace ${slug}`, slug })
      .returning({ id: organizations.id })
    if (!organization) throw new Error('setup: organization not created')
    const roles = [
      ['owner', 'owner', null],
      ['second-owner', 'owner', null],
      ['admin', 'admin', null],
      ['member', 'member', null],
      ['archived', 'member', new Date()],
    ] as const
    const ids: number[] = []
    for (const [label, role, archivedAt] of roles) {
      const [user] = await db
        .insert(users)
        .values({ name: `${label} of ${slug}`, email: `${label}@${slug}.example.com` })
        .returning({ id: users.id })
      if (!user) throw new Error('setup: user not created')
      await db.insert(members).values({ organizationId: organization.id, userId: user.id, role, archivedAt })
      ids.push(user.id)
    }
    const [ownerId, secondOwnerId, adminId, memberId, archivedId] = ids as [number, number, number, number, number]
    return { organizationId: organization.id, slug, ownerId, secondOwnerId, adminId, memberId, archivedId }
  }
  return { a: await seedOne('workspace-a'), b: await seedOne('workspace-b') }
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
