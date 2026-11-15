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

  test('sign-up has a fixed toast for an account that waits for its email to be verified', () => {
    expect(authFeedback.signUp.verificationRequired).toEqual({
      description: 'Se este e-mail puder ser usado, enviamos um link para confirmá-lo. Confira sua caixa de entrada.',
      title: 'Confirme seu e-mail',
      type: 'success',
    })
  })

  test('the password reset request has its failure and a success that does not tell whether the account exists', () => {
    expect(authFeedback.requestPasswordReset.failure('Muitas tentativas.')).toEqual({
      description: 'Muitas tentativas.',
      title: 'Falha ao enviar o link',
      type: 'error',
    })
    expect(authFeedback.requestPasswordReset.success).toEqual({
      description: 'Se houver uma conta com esse e-mail, enviamos um link para redefinir a senha.',
      title: 'Confira seu e-mail',
      type: 'success',
    })
  })

  test('the new password has its failure and success toasts', () => {
    expect(authFeedback.resetPassword.failure('Este link é inválido ou expirou. Peça um novo.')).toEqual({
      description: 'Este link é inválido ou expirou. Peça um novo.',
      title: 'Falha ao redefinir a senha',
      type: 'error',
    })
    expect(authFeedback.resetPassword.success).toEqual({
      description: 'Sua senha foi alterada. Entre com a nova senha.',
      title: 'Senha redefinida',
      type: 'success',
    })
  })
})
