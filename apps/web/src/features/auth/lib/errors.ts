export type AuthError = { code?: string; message?: string; status: number }

export type AuthResult = { error: AuthError | null }

/** The slice of the Better Auth client the forms use, so a test can hand in a fake. */
export type AuthApi = {
  signIn: { email: (input: { email: string; password: string }) => Promise<AuthResult> }
  signUp: { email: (input: { name: string; email: string; password: string }) => Promise<AuthResult> }
}

export const genericMessage = 'Não foi possível concluir agora. Tente novamente.'

const byCode: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: 'E-mail ou senha incorretos.',
  USER_ALREADY_EXISTS: 'Já existe uma conta com este e-mail.',
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: 'Já existe uma conta com este e-mail.',
  PASSWORD_TOO_SHORT: 'A senha deve ter ao menos 8 caracteres.',
  PASSWORD_TOO_LONG: 'A senha deve ter no máximo 128 caracteres.',
  INVALID_EMAIL: 'Informe um e-mail válido.',
}

/** pt-BR form message for an api error; the api's own English text never reaches the screen. */
export function authErrorMessage(error: AuthError): string {
  return (error.code && byCode[error.code]) || genericMessage
}
