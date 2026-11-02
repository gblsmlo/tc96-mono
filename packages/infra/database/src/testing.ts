import { existsSync, mkdirSync, renameSync, rmSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { SQL } from 'bun'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate as migrateBunSql } from 'drizzle-orm/bun-sql/migrator'
import { migrate } from 'drizzle-orm/pglite/migrator'
import { createDb, type Database } from './clients/postgres'
import * as schema from './schemas'
import { members, organizations, users } from './schemas'

const migrationsFolder = `${import.meta.dir}/../drizzle`

// The migrated data directory. Running every migration costs about 2 s of CPU (far more when every package's suite
// boots one at once), loading the dump of its result a fraction of that. The dump is a file named by a hash of the
// migrations and PGlite's version, so a changed migration builds a new one and no stale template is ever loaded; one
// process builds it (a lock directory), the others wait for the file. Only the immutable dump is shared: every
// database loads its own copy, so a row written in one never reaches another.
const cacheDir = `${import.meta.dir}/../node_modules/.cache/tc96-pglite`
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

async function templateKey() {
  const hash = new Bun.CryptoHasher('sha256')
  const pglite = (await Bun.file(
    Bun.fileURLToPath(import.meta.resolve('@electric-sql/pglite/package.json')),
  ).json()) as {
    version: string
  }
  hash.update(pglite.version)
  const files = [...new Bun.Glob('**/*').scanSync({ cwd: migrationsFolder })].sort()
  for (const file of files) hash.update(`${file}\0`).update(await Bun.file(`${migrationsFolder}/${file}`).bytes())
  return hash.digest('hex').slice(0, 16)
}

async function buildTemplate(path: string) {
  const client = new PGlite()
  await migrate(drizzle({ client, schema, casing: 'snake_case' }), { migrationsFolder })
  const dump = await client.dumpDataDir('none')
  await client.close()
  const partial = `${path}.${process.pid}.partial`
  await Bun.write(partial, dump)
  renameSync(partial, path) // atomic: a reader sees the whole file or none
}

async function ensureTemplate(path: string) {
  const lock = `${path}.lock`
  mkdirSync(cacheDir, { recursive: true })
  for (let waited = 0; !existsSync(path); waited += 100) {
    try {
      mkdirSync(lock)
    } catch {
      // Another process builds it. A lock older than a minute belongs to a process that died: take it over.
      if (waited >= 60_000) rmSync(lock, { force: true, recursive: true })
      await sleep(100)
      continue
    }
    try {
      if (!existsSync(path)) await buildTemplate(path)
    } finally {
      rmSync(lock, { force: true, recursive: true })
    }
  }
}

let template: Promise<Blob> | undefined
const migratedTemplate = () =>
  (template ??= (async () => {
    const path = `${cacheDir}/${await templateKey()}.tar`
    await ensureTemplate(path)
    return new Blob([await Bun.file(path).arrayBuffer()])
  })())

// PGlite built from the migrations, so a test runs the same SQL the deploy runs.
export async function createTestDb() {
  const loadDataDir = await migratedTemplate()
  const client = await PGlite.create({ loadDataDir })
  return drizzle({ client, schema, casing: 'snake_case' })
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
