import type { AuthFeedbackToast } from './auth-client'

const failure =
  (title: string) =>
  (description: string): AuthFeedbackToast => ({ description, title, type: 'error' })

/** The toasts of sign-in and sign-up: `failure(message)` with the flow's title, and a fixed `success`. */
export const authFeedback = {
  signIn: {
    failure: failure('Falha ao entrar'),
    success: {
      description: 'Sessão iniciada com sucesso.',
      title: 'Bem-vindo de volta',
      type: 'success',
    } satisfies AuthFeedbackToast,
  },
  signUp: {
    failure: failure('Falha ao criar conta'),
    success: {
      description: 'Sua conta foi criada com sucesso.',
      title: 'Conta criada',
      type: 'success',
    } satisfies AuthFeedbackToast,
  },
} as const
