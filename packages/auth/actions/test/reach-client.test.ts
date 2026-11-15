import { describe, expect, test } from 'bun:test'
import { NETWORK_ERROR_MESSAGE } from '../src/auth-messages'
import { reachClient } from '../src/reach-client'

describe('reachClient', () => {
  test('returns what the call resolves to, error or not', async () => {
    const answer = { data: { token: 't' }, error: null }
    expect(await reachClient(async () => answer)).toBe(answer)

    const failed = { error: { code: 'INVALID_TOKEN', message: 'Invalid token', status: 400 } }
    expect(await reachClient(async () => failed)).toBe(failed)
  })

  test('a call that rejects resolves to an error with the network message and no code', async () => {
    expect(
      await reachClient(async () => {
        throw new TypeError('fetch failed')
      }),
    ).toStrictEqual({ error: { message: NETWORK_ERROR_MESSAGE } })
  })
})
