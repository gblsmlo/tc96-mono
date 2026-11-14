import { describe, expect, test } from 'bun:test'
import { EMAIL_TAKEN_CODE } from '../src/auth-messages'
import { signUpWithEmail } from '../src/sign-up-with-email'
import { fakeAuthClient } from './fake-auth-client'

const input = { name: '  Ana Lima ', email: ' ana@example.com  ', password: ' 12345678 ' }

describe('signUpWithEmail', () => {
  test('trims name and email, keeps the password as typed and resolves to ok', async () => {
    const client = fakeAuthClient()

    expect(await signUpWithEmail(client, input)).toEqual({ ok: true })
    expect(client.signUp.email).toHaveBeenCalledTimes(1)
    expect(client.signUp.email).toHaveBeenCalledWith({
      name: 'Ana Lima',
      email: 'ana@example.com',
      password: ' 12345678 ',
    })
  })

  test('an email already registered resolves with field: email, without throwing', async () => {
    const client = fakeAuthClient({ error: { code: EMAIL_TAKEN_CODE, message: 'User already exists' } })

    expect(await signUpWithEmail(client, input)).toStrictEqual({
      ok: false,
      code: EMAIL_TAKEN_CODE,
      message: 'Este e-mail já está cadastrado. Tente entrar.',
      field: 'email',
    })
  })

  test('any other failure resolves to ok: false without a field, without throwing', async () => {
    const short = fakeAuthClient({ error: { code: 'PASSWORD_TOO_SHORT', message: 'Password too short' } })
    expect(await signUpWithEmail(short, input)).toStrictEqual({
      ok: false,
      code: 'PASSWORD_TOO_SHORT',
      message: 'A senha precisa ter ao menos 8 caracteres.',
    })

    const empty = fakeAuthClient({ error: { code: null, message: null } })
    expect(await signUpWithEmail(empty, input)).toStrictEqual({
      ok: false,
      message: 'Não foi possível criar a conta.',
    })
  })
})
