import { describe, expect, test } from 'bun:test'
import { requestPasswordReset } from '../src/request-password-reset'
import { fakeAuthClient } from './fake-auth-client'

const RESET_PAGE = 'http://localhost:3000/reset-password'

describe('requestPasswordReset', () => {
  test('trims the email, sends redirectTo and resolves to ok', async () => {
    const client = fakeAuthClient()

    expect(await requestPasswordReset(client, { email: '  ana@example.com ' }, { redirectTo: RESET_PAGE })).toEqual({
      ok: true,
    })
    expect(client.requestPasswordReset).toHaveBeenCalledTimes(1)
    expect(client.requestPasswordReset).toHaveBeenCalledWith({ email: 'ana@example.com', redirectTo: RESET_PAGE })
  })

  test('a server without a reset sender resolves with its pt-BR message, without throwing', async () => {
    const client = fakeAuthClient({
      error: { code: 'RESET_PASSWORD_DISABLED', message: "Reset password isn't enabled", status: 400 },
    })

    expect(await requestPasswordReset(client, { email: 'ana@example.com' }, { redirectTo: RESET_PAGE })).toStrictEqual({
      ok: false,
      code: 'RESET_PASSWORD_DISABLED',
      message: 'A redefinição de senha não está disponível no momento.',
    })
  })

  test('the rate limiter (429, no code) resolves with the pt-BR message, not the English one', async () => {
    const client = fakeAuthClient({ error: { message: 'Too many requests. Please try again later.', status: 429 } })

    expect(await requestPasswordReset(client, { email: 'ana@example.com' }, { redirectTo: RESET_PAGE })).toStrictEqual({
      ok: false,
      message: 'Muitas tentativas seguidas. Aguarde alguns instantes e tente de novo.',
    })
  })

  test('an empty error falls back to the action message', async () => {
    const client = fakeAuthClient({ error: {} })

    expect(await requestPasswordReset(client, { email: 'ana@example.com' }, { redirectTo: RESET_PAGE })).toStrictEqual({
      ok: false,
      message: 'Não foi possível enviar o link de redefinição.',
    })
  })
})
