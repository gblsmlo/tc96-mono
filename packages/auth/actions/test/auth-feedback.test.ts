import { describe, expect, test } from 'bun:test'
import { authFeedback } from '../src/auth-feedback'

describe('authFeedback', () => {
  // Moved from tc96-mono apps/web/test/auth-feedback.test.ts, unchanged.
  test('builds an error toast with the flow title and the given description', () => {
    expect(authFeedback.signIn.failure('E-mail ou senha incorretos.')).toEqual({
      description: 'E-mail ou senha incorretos.',
      title: 'Falha ao entrar',
      type: 'error',
    })
    expect(authFeedback.signUp.failure('x').title).toBe('Falha ao criar conta')
  })

  test('builds the sign-up failure toast with the given description', () => {
    expect(authFeedback.signUp.failure('Este e-mail já está cadastrado. Tente entrar.')).toEqual({
      description: 'Este e-mail já está cadastrado. Tente entrar.',
      title: 'Falha ao criar conta',
      type: 'error',
    })
  })

  test('has the fixed success toasts of sign-in and sign-up', () => {
    expect(authFeedback.signIn.success).toEqual({
      description: 'Sessão iniciada com sucesso.',
      title: 'Bem-vindo de volta',
      type: 'success',
    })
    expect(authFeedback.signUp.success).toEqual({
      description: 'Sua conta foi criada com sucesso.',
      title: 'Conta criada',
      type: 'success',
    })
  })
})
