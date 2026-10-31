import { describe, expect, test } from 'bun:test'
import { Glob } from 'bun'
import { eq, getTableName, is } from 'drizzle-orm'
import { getTableConfig, PgTable } from 'drizzle-orm/pg-core'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import * as schema from '../src/schemas'
import { createTestDb, seedWorkspaces } from '../src/testing'

// The shape of the model, read from the tables: tenancy (ADR-0001 §2), the one record registry (ADR-0002).

const tables = (Object.values(schema) as unknown[]).filter((value): value is PgTable => is(value, PgTable))
const named = (name: string) => {
  const table = tables.find((candidate) => getTableName(candidate) === name)
  if (!table) throw new Error(`setup: no table ${name}`)
  return table
}
// A column's name is its key until the db's casing applies, so compare in snake_case.
const snake = (name: string) => name.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`)
const rejected = async (query: PromiseLike<unknown>) => {
  try {
    await query
    return false
  } catch {
    return true
  }
}
// Each FK of a table: its own columns and the table it points at.
const foreignKeys = (table: PgTable) =>
  getTableConfig(table).foreignKeys.map((fk) => {
    const reference = fk.reference()
    return {
      columns: reference.columns.map((column) => snake(column.name)),
      foreignColumns: reference.foreignColumns.map((column) => snake(column.name)),
      nullable: reference.columns.some((column) => !column.notNull),
      target: getTableName(reference.foreignTable),
    }
  })

// Tables that belong to no workspace: the user, Better Auth's, and the workspace itself.
const notTenant = ['users', 'sessions', 'accounts', 'verifications', 'organizations', 'members', 'invitations']

describe('I02: every domain table is scoped by organization_id', () => {
  const domain = tables.filter((table) => !notTenant.includes(getTableName(table)))

  test('there is a domain table to check', () => {
    expect(domain.map(getTableName)).toContain('records')
  })

  test.each(domain.map((table) => [getTableName(table), table] as const))(
    '%s has organization_id not null, with an FK to organizations',
    (_name, table) => {
      const column = getTableConfig(table).columns.find((candidate) => snake(candidate.name) === 'organization_id')
      expect(column?.notNull).toBe(true)
      expect(foreignKeys(table)).toContainEqual({
        columns: ['organization_id'],
        foreignColumns: ['id'],
        nullable: false,
        target: 'organizations',
      })
    },
  )

  test('the allowlist names no table that is gone', () => {
    const names = tables.map(getTableName)
    for (const name of notTenant) expect(names).toContain(name)
  })
})

describe('I05: a reference to a record is a foreign key', () => {
  // The one append-only trail that outlives its record (ADR-0002 rule 3).
  const typeIdWithoutFk = ['activity_events']

  // The tables whose id is a record: class-table shape, the primary key is an FK to records.
  const recordTables = new Set(
    ['records', ...tables.map(getTableName)].filter(
      (name) =>
        name === 'records' ||
        foreignKeys(named(name)).some((fk) => fk.target === 'records' && fk.columns.join() === 'id'),
    ),
  )

  test.each(tables.map((table) => [getTableName(table), table] as const))(
    '%s has no two nullable FKs to different record tables',
    (_name, table) => {
      const nullableTargets = foreignKeys(table)
        .filter((fk) => fk.nullable && recordTables.has(fk.target))
        .map((fk) => fk.target)
      expect(new Set(nullableTargets).size).toBeLessThanOrEqual(1)
    },
  )

  test.each(tables.map((table) => [getTableName(table), table] as const))(
    '%s has no *_type/*_id pair without an FK',
    (name, table) => {
      if (typeIdWithoutFk.includes(name)) return
      const config = getTableConfig(table)
      const fkColumns = new Set(foreignKeys(table).flatMap((fk) => fk.columns))
      const names = config.columns.map((column) => snake(column.name))
      const pairs = names
        .filter((column) => column.endsWith('_type') && column.length > '_type'.length)
        .map((column) => `${column.slice(0, -'_type'.length)}_id`)
        .filter((idColumn) => names.includes(idColumn) && !fkColumns.has(idColumn))
      expect(pairs).toEqual([])
    },
  )
})

describe('I04: one record_type enum, and no type name written elsewhere', () => {
  const srcRoot = join(import.meta.dir, '..', 'src')
  const coreRoot = join(import.meta.dir, '..', '..', '..', 'core')

  test("pgEnum('record_type' appears only in records.ts", async () => {
    const found: string[] = []
    for await (const path of new Glob('**/*.ts').scan({ cwd: srcRoot })) {
      if (readFileSync(join(srcRoot, path), 'utf8').includes("pgEnum('record_type'")) found.push(path)
    }
    expect(found).toEqual(['schemas/records.ts'])
  })

  test('no cross-cutting package holds a record type name as a literal', async () => {
    const names = schema.recordType.enumValues
    // `records` is the registry: it names the types, and its query.ts is pinned to the enum by I47, so it is not listed.
    const crossCutting = ['activity', 'tags', 'links', 'saved-views', 'documents']
    const hits: string[] = []
    for (const pkg of crossCutting.filter((name) => readdirSync(coreRoot).includes(name))) {
      const base = join(coreRoot, pkg, 'src')
      for await (const path of new Glob('**/*.ts').scan({ cwd: base })) {
        const text = readFileSync(join(base, path), 'utf8')
        for (const name of names) {
          if (new RegExp(`['"\`]${name}['"\`]`).test(text)) hits.push(`${pkg}/src/${path}: ${name}`)
        }
      }
    }
    expect(hits).toEqual([])
  })
})

describe('the workspace tables', () => {
  test('seedWorkspaces writes two workspaces with their members; a user belongs once to a workspace', async () => {
    const db = await createTestDb()
    const { a, b } = await seedWorkspaces(db)
    expect(a.organizationId).not.toBe(b.organizationId)
    expect(new Set([a.ownerId, a.secondOwnerId, a.adminId, a.memberId, a.archivedId]).size).toBe(5)
    const rows = await db.select().from(schema.members).where(eq(schema.members.organizationId, a.organizationId))
    expect(rows.map((row) => [row.userId, row.role, row.archivedAt !== null])).toEqual([
      [a.ownerId, 'owner', false],
      [a.secondOwnerId, 'owner', false],
      [a.adminId, 'admin', false],
      [a.memberId, 'member', false],
      [a.archivedId, 'member', true],
    ])
    expect(
      await rejected(
        db.insert(schema.members).values({ organizationId: a.organizationId, userId: a.ownerId, role: 'member' }),
      ),
    ).toBe(true)
    await db.$client.close()
  })

  test('a record needs a workspace, and a slug is unique', async () => {
    const db = await createTestDb()
    const { a } = await seedWorkspaces(db)
    const [row] = await db
      .insert(schema.records)
      .values({ type: 'note', organizationId: a.organizationId })
      .returning({ id: schema.records.id })
    expect(row?.id).toBeGreaterThan(0)
    expect(await rejected(db.insert(schema.organizations).values({ name: 'Again', slug: a.slug }))).toBe(true)
    expect(await rejected(db.insert(schema.records).values({ type: 'note', organizationId: 999 }))).toBe(true)
    await db.$client.close()
  })
})
