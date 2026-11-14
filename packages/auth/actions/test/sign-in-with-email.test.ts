import { describe, expect, test } from 'bun:test'
import { signInWithEmail } from '../src/sign-in-with-email'
import { fakeAuthClient } from './fake-auth-client'

describe('signInWithEmail', () => {
  test('trims the email, keeps the password as typed and resolves to ok', async () => {
    const client = fakeAuthClient()
    const result = await signInWithEmail(client, { email: '  ana@example.com ', password: ' secret ' })

    expect(result).toEqual({ ok: true })
    expect(client.signIn.email).toHaveBeenCalledTimes(1)
    expect(client.signIn.email).toHaveBeenCalledWith({ email: 'ana@example.com', password: ' secret ' })
  })

  test('an invalid credential resolves to ok: false with the code and its pt-BR message, without throwing', async () => {
    const client = fakeAuthClient({
      error: { code: 'INVALID_EMAIL_OR_PASSWORD', message: 'Invalid email or password' },
    })
    const result = await signInWithEmail(client, { email: 'ana@example.com', password: 'wrong' })

    expect(result).toStrictEqual({
      ok: false,
      code: 'INVALID_EMAIL_OR_PASSWORD',
      message: 'E-mail ou senha incorretos.',
    })
  })

  test('an unknown code keeps the server message, and an empty error falls back, never with a field', async () => {
    const unknown = fakeAuthClient({ error: { code: 'SOME_NEW_CODE', message: 'from the server' } })
    expect(await signInWithEmail(unknown, { email: 'a@b.co', password: 'x' })).toStrictEqual({
      ok: false,
      code: 'SOME_NEW_CODE',
      message: 'from the server',
    })

    const empty = fakeAuthClient({ error: {} })
    expect(await signInWithEmail(empty, { email: 'a@b.co', password: 'x' })).toStrictEqual({
      ok: false,
      message: 'Não foi possível autenticar.',
    })
  })
})
