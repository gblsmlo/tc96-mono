import { describe, expect, test } from 'bun:test'
import { signOut } from '../src/sign-out'
import { fakeAuthClient } from './fake-auth-client'

describe('signOut', () => {
  test('a successful sign-out resolves to ok', async () => {
    const client = fakeAuthClient()

    expect(await signOut(client)).toEqual({ ok: true })
    expect(client.signOut).toHaveBeenCalledTimes(1)
  })

  test('a failed sign-out resolves to ok: false with a message, without throwing', async () => {
    const withMessage = fakeAuthClient({ error: { code: 'FAILED_TO_GET_SESSION', message: 'Failed to get session' } })
    expect(await signOut(withMessage)).toStrictEqual({
      ok: false,
      code: 'FAILED_TO_GET_SESSION',
      message: 'Failed to get session',
    })

    const empty = fakeAuthClient({ error: {} })
    expect(await signOut(empty)).toStrictEqual({ ok: false, message: 'Não foi possível sair.' })
  })
})
