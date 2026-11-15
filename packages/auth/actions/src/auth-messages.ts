import type { AuthErrorLike } from './auth-client'

/**
 * The Better Auth error codes the email flows can hit (its base `emailAndPassword` routes, the password reset and the
 * email verification), in pt-BR.
 */
export const AUTH_ERROR_MESSAGES: Readonly<Record<string, string>> = {
  INVALID_EMAIL: 'Informe um e-mail válido.',
  INVALID_PASSWORD: 'Informe sua senha.',
  PASSWORD_TOO_SHORT: 'A senha precisa ter ao menos 8 caracteres.',
  PASSWORD_TOO_LONG: 'A senha pode ter no máximo 128 caracteres.',
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: 'Este e-mail já está cadastrado. Tente entrar.',
  INVALID_EMAIL_OR_PASSWORD: 'E-mail ou senha incorretos.',
  EMAIL_NOT_VERIFIED: 'Confirme seu e-mail antes de entrar. Abra o link que enviamos para você.',
  INVALID_TOKEN: 'Este link é inválido ou expirou. Peça um novo.',
  TOKEN_EXPIRED: 'Este link é inválido ou expirou. Peça um novo.',
  RESET_PASSWORD_DISABLED: 'A redefinição de senha não está disponível no momento.',
  USER_NOT_FOUND: 'Não encontramos essa conta.',
}

/** The code of a sign-up whose email is already registered: the one error shown on a field (`email`). */
export const EMAIL_TAKEN_CODE = 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL'

/** The code of a reset link that is unknown, expired or already used (`resetPassword`). */
export const INVALID_TOKEN_CODE = 'INVALID_TOKEN'

/** Better Auth's rate limiter answers 429 with an English message and no code. */
const TOO_MANY_REQUESTS = 429
const TOO_MANY_REQUESTS_MESSAGE = 'Muitas tentativas seguidas. Aguarde um minuto e tente de novo.'

/**
 * The message to show for `error`: the pt-BR text of a known code, else the rate limiter's (status 429), else the
 * server's message, else `fallback`.
 */
export function authErrorMessage(error: AuthErrorLike | null | undefined, fallback: string): string {
  if (!error) return fallback
  // Own keys only: a code such as `constructor` must not reach Object.prototype.
  const known =
    error.code && Object.hasOwn(AUTH_ERROR_MESSAGES, error.code) ? AUTH_ERROR_MESSAGES[error.code] : undefined
  if (known) return known
  if (error.status === TOO_MANY_REQUESTS) return TOO_MANY_REQUESTS_MESSAGE
  return error.message || fallback
}
