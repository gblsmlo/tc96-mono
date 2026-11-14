import type { AuthErrorLike } from './auth-client'

/** The Better Auth error codes the email flows can hit (its base `emailAndPassword` routes), in pt-BR. */
export const AUTH_ERROR_MESSAGES: Readonly<Record<string, string>> = {
  INVALID_EMAIL: 'Informe um e-mail válido.',
  INVALID_PASSWORD: 'Informe sua senha.',
  PASSWORD_TOO_SHORT: 'A senha precisa ter ao menos 8 caracteres.',
  PASSWORD_TOO_LONG: 'A senha pode ter no máximo 128 caracteres.',
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: 'Este e-mail já está cadastrado. Tente entrar.',
  INVALID_EMAIL_OR_PASSWORD: 'E-mail ou senha incorretos.',
}

/** The code of a sign-up whose email is already registered: the one error shown on a field (`email`). */
export const EMAIL_TAKEN_CODE = 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL'

/** The message to show for `error`: the pt-BR text of a known code, else the server's message, else `fallback`. */
export function authErrorMessage(error: AuthErrorLike | null | undefined, fallback: string): string {
  if (!error) return fallback
  // Own keys only: a code such as `constructor` must not reach Object.prototype.
  const known =
    error.code && Object.hasOwn(AUTH_ERROR_MESSAGES, error.code) ? AUTH_ERROR_MESSAGES[error.code] : undefined
  return known || error.message || fallback
}
