interface AuthErrorLike {
  code?: string | null
  message?: string | null
}

export interface AuthFeedbackToast {
  description: string
  title: string
  type: 'error' | 'success'
}

/** Better Auth error codes this flow can hit, from its base `emailAndPassword` routes. */
const MESSAGES: Record<string, string> = {
  INVALID_EMAIL: 'Informe um e-mail válido.',
  INVALID_PASSWORD: 'Informe sua senha.',
  PASSWORD_TOO_SHORT: 'A senha precisa ter ao menos 8 caracteres.',
  PASSWORD_TOO_LONG: 'A senha pode ter no máximo 128 caracteres.',
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: 'Este e-mail já está cadastrado. Tente entrar.',
  INVALID_EMAIL_OR_PASSWORD: 'E-mail ou senha incorretos.',
}

export const EMAIL_TAKEN_CODE = 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL'

export function authErrorMessage(error: AuthErrorLike | null | undefined, fallback: string): string {
  if (!error) return fallback
  return (error.code && MESSAGES[error.code]) || error.message || fallback
}

const failure =
  (title: string) =>
  (description: string): AuthFeedbackToast => ({ description, title, type: 'error' })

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
