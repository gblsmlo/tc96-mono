import { describe, expect, test } from 'bun:test'
import { authErrorMessage, authFeedback, EMAIL_TAKEN_CODE } from '../src/features/auth/lib/feedback'

describe('authErrorMessage', () => {
  test('maps a known Better Auth code to its message', () => {
    expect(authErrorMessage({ code: 'INVALID_EMAIL_OR_PASSWORD' }, 'fallback')).toBe('E-mail ou senha incorretos.')
  })

  test('falls back to the error message for an unknown code', () => {
    expect(authErrorMessage({ code: 'SOME_NEW_CODE', message: 'from the server' }, 'fallback')).toBe('from the server')
  })

  test('falls back to the given message with no error', () => {
    expect(authErrorMessage(undefined, 'fallback')).toBe('fallback')
  })
})

describe('authFeedback', () => {
  test('builds an error toast with the flow title and the given description', () => {
    expect(authFeedback.signIn.failure('E-mail ou senha incorretos.')).toEqual({
      description: 'E-mail ou senha incorretos.',
      title: 'Falha ao entrar',
      type: 'error',
    })
    expect(authFeedback.signUp.failure('x').title).toBe('Falha ao criar conta')
  })

  test('maps the taken-email code to its message', () => {
    expect(authErrorMessage({ code: EMAIL_TAKEN_CODE }, 'fallback')).toBe(
      'Este e-mail já está cadastrado. Tente entrar.',
    )
  })
})
