import type { AuthFeedbackToast } from './auth-client'

const failure =
  (title: string) =>
  (description: string): AuthFeedbackToast => ({ description, title, type: 'error' })

const success = (title: string, description: string) =>
  ({ description, title, type: 'success' }) satisfies AuthFeedbackToast

/**
 * The toasts of the email flows: per flow, `failure(message)` with the flow's title and a fixed `success`; sign-up also
 * has `verificationRequired`, for an account created without a session that waits for its email to be verified.
 */
export const authFeedback = {
  signIn: {
    failure: failure('Falha ao entrar'),
    success: success('Bem-vindo de volta', 'Sessão iniciada com sucesso.'),
  },
  signUp: {
    failure: failure('Falha ao criar conta'),
    success: success('Conta criada', 'Sua conta foi criada com sucesso.'),
    // Neutral on purpose: under `requireEmailVerification` an email already registered gets the same answer, and Better
    // Auth sends it nothing unless the server wires `onExistingUserSignUp`.
    verificationRequired: success(
      'Confirme seu e-mail',
      'Se este e-mail puder ser usado, enviamos um link para confirmá-lo. Confira sua caixa de entrada.',
    ),
  },
  requestPasswordReset: {
    failure: failure('Falha ao enviar o link'),
    // The same answer whether the account exists or not: Better Auth does not tell, and neither does the toast.
    success: success(
      'Confira seu e-mail',
      'Se houver uma conta com esse e-mail, enviamos um link para redefinir a senha.',
    ),
  },
  resetPassword: {
    failure: failure('Falha ao redefinir a senha'),
    success: success('Senha redefinida', 'Sua senha foi alterada. Entre com a nova senha.'),
  },
} as const
