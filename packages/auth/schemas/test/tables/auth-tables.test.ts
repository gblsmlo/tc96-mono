import { describe, expect, test } from 'bun:test'
import { getTableName, is, type Table } from 'drizzle-orm'
import { toSnakeCase } from 'drizzle-orm/casing'
import { bigint, getTableConfig, IndexedColumn, integer, pgTable, text, type PgTable } from 'drizzle-orm/pg-core'
import { authSchema, timestamps } from '../../src/tables'
import { users } from '../schema'

const schema = authSchema({ users })

const config = (table: PgTable) => getTableConfig(table)

const columnsOf = (table: PgTable) => config(table).columns.map((column) => toSnakeCase(column.name))

const indexesOf = (table: PgTable) =>
  config(table).indexes.map((index) => ({
    name: index.config.name,
    columns: index.config.columns.map((column) =>
      is(column, IndexedColumn) ? toSnakeCase(column.name ?? '') : column,
    ),
  }))

const foreignKeysOf = (table: PgTable) =>
  config(table).foreignKeys.map((foreignKey) => {
    const reference = foreignKey.reference()
    return {
      columns: reference.columns.map((column) => toSnakeCase(column.name)),
      target: `${getTableName(reference.foreignTable as Table)}.${reference.foreignColumns.map((column) => column.name).join(',')}`,
      onDelete: foreignKey.onDelete,
    }
  })

describe('authSchema', () => {
  test('returns exactly the six auth tables', () => {
    expect(Object.keys(schema).sort()).toEqual([
      'accounts',
      'invitations',
      'members',
      'organizations',
      'sessions',
      'verifications',
    ])
    expect(Object.entries(schema).map(([key, table]) => [key, getTableName(table)])).toEqual(
      Object.keys(schema).map((key) => [key, key]),
    )
  })

  test('builds new tables on every call, bound to the users table it receives', () => {
    const other = authSchema({ users })
    expect(other.sessions).not.toBe(schema.sessions)
    expect(foreignKeysOf(other.sessions)).toEqual(foreignKeysOf(schema.sessions))
  })

  test('declares the columns of the consumer, in snake_case', () => {
    expect(columnsOf(schema.organizations)).toEqual(['id', 'name', 'slug', 'logo', 'metadata', 'created_at'])
    expect(columnsOf(schema.sessions)).toEqual([
      'id',
      'token',
      'expires_at',
      'ip_address',
      'user_agent',
      'user_id',
      'active_organization_id',
      'created_at',
      'updated_at',
    ])
    expect(columnsOf(schema.accounts)).toEqual([
      'id',
      'account_id',
      'provider_id',
      'user_id',
      'access_token',
      'refresh_token',
      'id_token',
      'access_token_expires_at',
      'refresh_token_expires_at',
      'scope',
      'password',
      'created_at',
      'updated_at',
    ])
    expect(columnsOf(schema.verifications)).toEqual([
      'id',
      'identifier',
      'value',
      'expires_at',
      'created_at',
      'updated_at',
    ])
    expect(columnsOf(schema.members)).toEqual(['id', 'organization_id', 'user_id', 'role', 'created_at'])
    expect(columnsOf(schema.invitations)).toEqual([
      'id',
      'organization_id',
      'email',
      'role',
      'status',
      'expires_at',
      'inviter_id',
      'created_at',
    ])
  })

  test('gives every table an integer identity primary key', () => {
    for (const table of Object.values(schema)) {
      const id = config(table).columns.find((column) => column.name === 'id')
      expect({
        table: getTableName(table),
        type: id?.getSQLType(),
        primary: id?.primary,
        identity: id?.generatedIdentity?.type,
      }).toEqual({
        table: getTableName(table),
        type: 'integer',
        primary: true,
        identity: 'always',
      })
    }
  })

  test('keeps the defaults and unique constraints of the consumer', () => {
    expect(schema.members.role.default).toBe('member')
    expect(schema.invitations.status.default).toBe('pending')
    expect(schema.sessions.token.isUnique).toBe(true)
    expect(schema.organizations.slug.isUnique).toBe(true)
  })

  test('refreshes updatedAt on every update, in the client (invisible to the snapshot)', () => {
    expect(timestamps.updatedAt).toBe(timestamps.updatedAt)
    for (const table of [schema.sessions, schema.accounts, schema.verifications]) {
      expect(table.updatedAt.onUpdateFn).toBeFunction()
      expect(table.updatedAt.onUpdateFn?.()).toBeInstanceOf(Date)
    }
    expect(schema.sessions.createdAt.onUpdateFn).toBeUndefined()
  })

  test('names the seven indexes exactly as the consumer does', () => {
    expect(indexesOf(schema.organizations)).toEqual([])
    expect(indexesOf(schema.sessions)).toEqual([{ name: 'sessions_user_id_idx', columns: ['user_id'] }])
    expect(indexesOf(schema.accounts)).toEqual([{ name: 'accounts_user_id_idx', columns: ['user_id'] }])
    expect(indexesOf(schema.verifications)).toEqual([{ name: 'verifications_identifier_idx', columns: ['identifier'] }])
    expect(indexesOf(schema.members)).toEqual([
      { name: 'members_organization_id_idx', columns: ['organization_id'] },
      { name: 'members_user_id_idx', columns: ['user_id'] },
    ])
    expect(indexesOf(schema.invitations)).toEqual([
      { name: 'invitations_organization_id_idx', columns: ['organization_id'] },
      { name: 'invitations_email_idx', columns: ['email'] },
    ])
  })

  test('points every foreign key at users or organizations, with cascade or set null', () => {
    expect(foreignKeysOf(schema.organizations)).toEqual([])
    expect(foreignKeysOf(schema.verifications)).toEqual([])
    expect(foreignKeysOf(schema.sessions)).toEqual([
      { columns: ['user_id'], target: 'users.id', onDelete: 'cascade' },
      { columns: ['active_organization_id'], target: 'organizations.id', onDelete: 'set null' },
    ])
    expect(foreignKeysOf(schema.accounts)).toEqual([{ columns: ['user_id'], target: 'users.id', onDelete: 'cascade' }])
    expect(foreignKeysOf(schema.members)).toEqual([
      { columns: ['organization_id'], target: 'organizations.id', onDelete: 'cascade' },
      { columns: ['user_id'], target: 'users.id', onDelete: 'cascade' },
    ])
    expect(foreignKeysOf(schema.invitations)).toEqual([
      { columns: ['organization_id'], target: 'organizations.id', onDelete: 'cascade' },
      { columns: ['inviter_id'], target: 'users.id', onDelete: 'cascade' },
    ])
  })

  test('accepts only a users table whose id is an integer (checked by tsc)', () => {
    const integerUsers = pgTable('users', { id: integer().primaryKey() })
    const textUsers = pgTable('users', { id: text().primaryKey() })
    const bigintUsers = pgTable('users', { id: bigint({ mode: 'number' }).primaryKey() })

    expect(Object.keys(authSchema({ users: integerUsers }))).toHaveLength(6)
    // @ts-expect-error UsersTable requires an integer `id`: tsc --noEmit fails if this line stops being an error.
    const rejected = () => authSchema({ users: textUsers })
    // @ts-expect-error UsersTable requires an `integer()` id: a numeric bigint id would not match the integer FKs.
    const rejectedBigint = () => authSchema({ users: bigintUsers })
    expect([rejected, rejectedBigint]).toEqual([expect.any(Function), expect.any(Function)])
  })
})
