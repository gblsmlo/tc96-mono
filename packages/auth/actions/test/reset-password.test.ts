import { describe, expect, test } from 'bun:test'
import { INVALID_TOKEN_CODE } from '../src/auth-messages'
import { resetPassword } from '../src/reset-password'
import { fakeAuthClient } from './fake-auth-client'

describe('resetPassword', () => {
  test('sends the token and the new password as given and resolves to ok', async () => {
    const client = fakeAuthClient()

    expect(await resetPassword(client, { token: 'tok-123', password: ' new password ' })).toEqual({ ok: true })
    expect(client.resetPassword).toHaveBeenCalledTimes(1)
    expect(client.resetPassword).toHaveBeenCalledWith({ newPassword: ' new password ', token: 'tok-123' })
  })

  test('an expired or already used token resolves with INVALID_TOKEN and its pt-BR message', async () => {
    const client = fakeAuthClient({ error: { code: 'INVALID_TOKEN', message: 'Invalid token', status: 400 } })

    expect(await resetPassword(client, { token: 'used', password: '12345678' })).toStrictEqual({
      ok: false,
      code: INVALID_TOKEN_CODE,
      message: 'Este link é inválido ou expirou. Peça um novo.',
    })
  })

  test('a password the server refuses resolves with its pt-BR message', async () => {
    const client = fakeAuthClient({ error: { code: 'PASSWORD_TOO_SHORT', message: 'Password too short' } })

    expect(await resetPassword(client, { token: 't', password: '1' })).toStrictEqual({
      ok: false,
      code: 'PASSWORD_TOO_SHORT',
      message: 'A senha precisa ter ao menos 8 caracteres.',
    })
  })

  test('an empty error falls back to the action message', async () => {
    const client = fakeAuthClient({ error: { code: null, message: null } })

    expect(await resetPassword(client, { token: 't', password: '12345678' })).toStrictEqual({
      ok: false,
      message: 'Não foi possível redefinir a senha.',
    })
  })
})
