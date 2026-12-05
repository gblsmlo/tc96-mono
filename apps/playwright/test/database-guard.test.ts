import { describe, expect, test } from 'bun:test'
import { assertE2eDatabase, E2eDatabaseRefusal } from '../src/database-guard'
import { fakeSql } from './fake-sql'

describe('assertE2eDatabase', () => {
  test('passes when the server reached the expected e2e database', async () => {
    const { client, statements } = fakeSql({ database: 'tc96_e2e' })
    await assertE2eDatabase(client, 'tc96_e2e')
    expect(statements).toEqual(['select current_database() as name'])
  })

  test('refuses the dev database behind an e2e URL, as a query parameter would reach it', async () => {
    const { client } = fakeSql({ database: 'tc96' })
    await expect(assertE2eDatabase(client, 'tc96_e2e')).rejects.toThrow('reached the database "tc96"')
  })

  test('refuses another e2e database than the one expected', async () => {
    const { client } = fakeSql({ database: 'other_e2e' })
    await expect(assertE2eDatabase(client, 'tc96_e2e')).rejects.toBeInstanceOf(E2eDatabaseRefusal)
  })

  test('refuses a name that is not an e2e one, even when it is the one expected', async () => {
    const { client } = fakeSql({ database: 'tc96' })
    await expect(assertE2eDatabase(client, 'tc96')).rejects.toThrow('refusing')
  })
})
