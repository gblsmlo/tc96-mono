import { describe, expect, test } from 'bun:test'
import {
  forgotPasswordFieldErrors,
  resetPasswordFieldErrors,
  signInFieldErrors,
  signUpFieldErrors,
} from '../src/features/auth/lib/auth-field-errors'

describe('the field errors of the auth blocks', () => {
  test('valid values have no errors', () => {
    expect(signInFieldErrors({ email: 'ana@example.com', password: 'x' })).toBeUndefined()
    expect(signUpFieldErrors({ name: 'Ana', email: 'ana@example.com', password: 'senha-forte-1' })).toBeUndefined() // gitleaks:allow
    expect(resetPasswordFieldErrors({ password: 'senha-forte-1' })).toBeUndefined() // gitleaks:allow
    expect(forgotPasswordFieldErrors({ email: 'ana@example.com' })).toBeUndefined()
  })

  test('each invalid field carries the message of the auth family, and only the invalid ones', () => {
    expect(signInFieldErrors({ email: 'nope', password: '' })).toEqual({
      email: 'Informe um e-mail válido.',
      password: 'Informe sua senha.',
    })
    expect(forgotPasswordFieldErrors({ email: 'ana@example' })).toEqual({ email: 'Informe um e-mail válido.' })
    expect(
      signUpFieldErrors({ name: ' ', email: 'ana@example.com', password: 'senha-forte-1' }), // gitleaks:allow
    ).toEqual({
      name: 'Informe seu nome.',
    })
  })

  test('a new password shorter than the minimum fails on sign-up and on reset', () => {
    expect(signUpFieldErrors({ name: 'Ana', email: 'ana@example.com', password: 'curta' })?.password).toBeDefined()
    expect(resetPasswordFieldErrors({ password: 'curta' })?.password).toBeDefined()
  })
})
