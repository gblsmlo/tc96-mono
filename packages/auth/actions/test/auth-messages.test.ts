import { describe, expect, test } from 'bun:test'
import { AUTH_ERROR_MESSAGES, authErrorMessage, EMAIL_TAKEN_CODE } from '../src/auth-messages'

// Moved from tc96-mono apps/web/test/auth-feedback.test.ts (the authErrorMessage cases), unchanged.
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

  test('maps the taken-email code to its message', () => {
    expect(authErrorMessage({ code: EMAIL_TAKEN_CODE }, 'fallback')).toBe(
      'Este e-mail já está cadastrado. Tente entrar.',
    )
  })

  test('a known code wins over the server message, and an error with neither falls back', () => {
    expect(authErrorMessage({ code: 'PASSWORD_TOO_SHORT', message: 'Password too short' }, 'fallback')).toBe(
      'A senha precisa ter ao menos 8 caracteres.',
    )
    expect(authErrorMessage({ code: null, message: null }, 'fallback')).toBe('fallback')
    expect(authErrorMessage({}, 'fallback')).toBe('fallback')
  })

  test('a code named like an Object.prototype member is unknown, not a message', () => {
    expect(authErrorMessage({ code: 'constructor', message: 'from the server' }, 'fallback')).toBe('from the server')
    expect(authErrorMessage({ code: 'toString' }, 'fallback')).toBe('fallback')
    expect(authErrorMessage({ code: '__proto__' }, 'fallback')).toBe('fallback')
  })
})

describe('AUTH_ERROR_MESSAGES', () => {
  test('maps the six codes of the email flows to their pt-BR texts', () => {
    expect(AUTH_ERROR_MESSAGES).toEqual({
      INVALID_EMAIL: 'Informe um e-mail válido.',
      INVALID_PASSWORD: 'Informe sua senha.',
      PASSWORD_TOO_SHORT: 'A senha precisa ter ao menos 8 caracteres.',
      PASSWORD_TOO_LONG: 'A senha pode ter no máximo 128 caracteres.',
      USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: 'Este e-mail já está cadastrado. Tente entrar.',
      INVALID_EMAIL_OR_PASSWORD: 'E-mail ou senha incorretos.',
    })
    expect(EMAIL_TAKEN_CODE).toBe('USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL')
  })
})
