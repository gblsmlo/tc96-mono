import { describe, expect, test } from 'bun:test'
import { authErrorMessage } from '../src/features/auth/lib/feedback'

describe('authErrorMessage', () => {
  test('maps a known Better Auth code to its message', () => {
    expect(authErrorMessage({ code: 'INVALID_EMAIL_OR_PASSWORD' }, 'fallback')).toBe('Wrong email or password.')
  })

  test('falls back to the error message for an unknown code', () => {
    expect(authErrorMessage({ code: 'SOME_NEW_CODE', message: 'from the server' }, 'fallback')).toBe('from the server')
  })

  test('falls back to the given message with no error', () => {
    expect(authErrorMessage(undefined, 'fallback')).toBe('fallback')
  })
})
