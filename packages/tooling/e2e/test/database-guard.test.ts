import { describe, expect, test } from 'bun:test'
import type { SQL } from 'bun'
import { assertE2eDatabase } from '../src/database-guard'

/** A client whose server answers `current_database()` with `name`, recording the queries it ran. */
const serverOn = (name: string) => {
  const queries: string[] = []
  const client = (strings: TemplateStringsArray) => {
    queries.push(strings.join('?'))
    return Promise.resolve([{ name }])
  }
  return { client: client as unknown as SQL, queries }
}

describe('assertE2eDatabase', () => {
  test('passes when the server reached the expected e2e database', async () => {
    const { client, queries } = serverOn('tc96_e2e')
    await assertE2eDatabase(client, 'tc96_e2e')
    expect(queries).toEqual(['select current_database() as name'])
  })

  test('refuses the dev database behind an e2e URL, as a query parameter would reach it', async () => {
    const { client } = serverOn('tc96')
    await expect(assertE2eDatabase(client, 'tc96_e2e')).rejects.toThrow('reached the database "tc96"')
  })

  test('refuses another e2e database than the one expected', async () => {
    const { client } = serverOn('other_e2e')
    await expect(assertE2eDatabase(client, 'tc96_e2e')).rejects.toThrow('refusing')
  })

  test('refuses a name that is not an e2e one, even when it is the one expected', async () => {
    const { client } = serverOn('tc96')
    await expect(assertE2eDatabase(client, 'tc96')).rejects.toThrow('refusing')
  })
})
