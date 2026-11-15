import { describe, expect, mock, test } from 'bun:test'
import type { createDb } from '@tc96/database'
import { E2eDatabaseRefusal } from '../src/database-guard'
import { clusterUrlOf, migrateDatabase, openE2eDatabase, recreateDatabase } from '../src/e2e-database'
import { fakeSql } from './fake-sql'

// Each destructive step of the setup and the fixture, on a fake client: if one of them stopped calling the guard,
// the dev database would be the one dropped, migrated or deleted from, and these tests would fail.

describe('recreateDatabase', () => {
  test('drops the e2e database with force, then creates it', async () => {
    const { client, statements } = fakeSql({ database: 'postgres' })
    await recreateDatabase(client, 'tc96_e2e')
    expect(statements).toEqual(['drop database if exists "tc96_e2e" with (force)', 'create database "tc96_e2e"'])
  })

  test.each(['tc96', 'tc96_dev', `${'a'.repeat(60)}_e2e`, 'tc96_e2e"; drop database tc96; --'])(
    'refuses %p before any statement',
    async (name) => {
      const { client, statements } = fakeSql({ database: 'postgres' })
      await expect(recreateDatabase(client, name)).rejects.toBeInstanceOf(E2eDatabaseRefusal)
      expect(statements).toEqual([])
    },
  )

  test('says how to drop it by hand when the drop fails, and creates nothing', async () => {
    const { client, statements } = fakeSql({ database: 'postgres', failing: 'drop' })
    await expect(recreateDatabase(client, 'tc96_e2e')).rejects.toThrow(
      'docker compose exec -T db dropdb -U postgres --if-exists --force tc96_e2e',
    )
    expect(statements).toEqual(['drop database if exists "tc96_e2e" with (force)'])
  })
})

describe('migrateDatabase', () => {
  test('migrates once the owner connection proved it reached the e2e database', async () => {
    const { client, statements } = fakeSql({ database: 'tc96_e2e' })
    const migrate = mock(async () => 0)
    await migrateDatabase(client, 'tc96_e2e', migrate)
    expect(statements).toEqual(['select current_database() as name'])
    expect(migrate).toHaveBeenCalledTimes(1)
  })

  test('never migrates when the connection reached another database', async () => {
    const { client } = fakeSql({ database: 'tc96' })
    const migrate = mock(async () => 0)
    await expect(migrateDatabase(client, 'tc96_e2e', migrate)).rejects.toBeInstanceOf(E2eDatabaseRefusal)
    expect(migrate).not.toHaveBeenCalled()
  })

  test('says how to drop it by hand when db:migrate fails', async () => {
    const { client } = fakeSql({ database: 'tc96_e2e' })
    await expect(migrateDatabase(client, 'tc96_e2e', async () => 1)).rejects.toThrow('dropdb -U postgres')
  })
})

describe('openE2eDatabase', () => {
  /** A `createDb` that hands out a drizzle-shaped object around the fake client. */
  const connectTo = (database: string) => {
    const fake = fakeSql({ database })
    const connect = mock((_url: string) => ({ $client: fake.client }) as unknown as ReturnType<typeof createDb>)
    return { fake, connect }
  }

  test('returns the database once the server confirms it is the e2e one', async () => {
    const { fake, connect } = connectTo('tc96_e2e')
    const db = await openE2eDatabase('postgres://u:p@localhost:5432/tc96_e2e', 'tc96_e2e', connect)
    expect(db.$client).toBe(fake.client)
    expect(fake.state.closed).toBe(false)
  })

  test('closes the connection and refuses it when the server reached another database', async () => {
    const { fake, connect } = connectTo('tc96')
    await expect(openE2eDatabase('postgres://u:p@localhost:5432/tc96_e2e', 'tc96_e2e', connect)).rejects.toBeInstanceOf(
      E2eDatabaseRefusal,
    )
    expect(fake.state.closed).toBe(true)
    expect(fake.statements).toEqual(['select current_database() as name'])
  })
})

test('clusterUrlOf points the owner URL at the postgres database, keeping sslmode', () => {
  expect(clusterUrlOf('postgres://o:p@localhost:5432/tc96_e2e?sslmode=require')).toBe(
    'postgres://o:p@localhost:5432/postgres?sslmode=require',
  )
})
