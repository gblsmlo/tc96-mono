import { describe, expect, test } from 'bun:test'
import { EMAIL_TAKEN_CODE } from '../src/auth-messages'
import { signUpWithEmail } from '../src/sign-up-with-email'
import { fakeAuthClient } from './fake-auth-client'

const input = { name: '  Ana Lima ', email: ' ana@example.com  ', password: ' 12345678 ' }

describe('signUpWithEmail', () => {
  test('trims name and email, keeps the password as typed and resolves to ok', async () => {
    const client = fakeAuthClient()

    expect(await signUpWithEmail(client, input)).toEqual({ ok: true, verificationRequired: false })
    expect(client.signUp.email).toHaveBeenCalledTimes(1)
    expect(client.signUp.email).toHaveBeenCalledWith({
      name: 'Ana Lima',
      email: 'ana@example.com',
      password: ' 12345678 ',
    })
  })

  test('a session token means no verification is required', async () => {
    const client = fakeAuthClient(undefined, { data: { token: 'session-token' }, error: null })

    expect(await signUpWithEmail(client, input)).toStrictEqual({ ok: true, verificationRequired: false })
  })

  test('token: null (requireEmailVerification) resolves to ok with verificationRequired: true', async () => {
    const client = fakeAuthClient(undefined, { data: { token: null }, error: null })

    expect(await signUpWithEmail(client, input)).toStrictEqual({ ok: true, verificationRequired: true })
  })

  test('a response with no data at all (a test double) is a session, as before', async () => {
    expect(await signUpWithEmail(fakeAuthClient(undefined, { error: null }), input)).toStrictEqual({
      ok: true,
      verificationRequired: false,
    })
  })

  test('a success body without a string or null token fails closed with the fallback, never ok', async () => {
    const malformed = [
      { data: null, error: null },
      { data: {}, error: null },
      { data: { token: undefined }, error: null },
      { data: { token: 42 as unknown as string }, error: null },
    ]
    for (const response of malformed) {
      expect(await signUpWithEmail(fakeAuthClient(undefined, response), input)).toStrictEqual({
        ok: false,
        message: 'Não foi possível criar a conta.',
      })
    }
  })

  test('a client call that rejects (fetch failed) resolves to the network message, without throwing', async () => {
    const client = fakeAuthClient()
    client.signUp.email.mockImplementation(() => Promise.reject(new TypeError('fetch failed')))

    expect(await signUpWithEmail(client, input)).toStrictEqual({
      ok: false,
      message: 'Sem conexão com o servidor. Tente de novo.',
    })
  })

  test('passes callbackURL when given, and sends none otherwise', async () => {
    const client = fakeAuthClient()

    await signUpWithEmail(client, input, { callbackURL: 'http://localhost:4000/' })

    expect(client.signUp.email).toHaveBeenCalledWith({
      name: 'Ana Lima',
      email: 'ana@example.com',
      password: ' 12345678 ',
      callbackURL: 'http://localhost:4000/',
    })
    await signUpWithEmail(client, input, { callbackURL: '' })
    expect(client.signUp.email.mock.calls[1]?.[0]).not.toHaveProperty('callbackURL')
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
