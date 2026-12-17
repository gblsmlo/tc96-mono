import { FORBIDDEN_ORIGIN_CODE, TOO_MANY_ATTEMPTS_CODE } from '@tc96/auth-schemas/errors'
import type { AuthErrorLike } from './auth-client'

const REFUSED_ORIGIN_MESSAGE = 'Esta página não está autorizada a acessar sua conta. Fale com o suporte.'

/**
 * The error codes the email flows can hit, in pt-BR: Better Auth's (its base `emailAndPassword` routes, the password
 * reset, the email verification, the origin checks of the URLs they carry, and the invitation routes of the
 * organization plugin) and the api's own (`@tc96/auth-schemas/errors`: the limit of failed sign-ins per email, and a
 * mutation from a refused origin).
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
  // The api refused the page's origin or a URL it sent (`callbackURL`, `redirectTo`): a deploy whose URLs do not
  // match, which the visitor cannot fix.
  INVALID_ORIGIN: REFUSED_ORIGIN_MESSAGE,
  [FORBIDDEN_ORIGIN_CODE]: REFUSED_ORIGIN_MESSAGE,
  INVALID_CALLBACK_URL: 'O endereço de retorno não é permitido. Fale com o suporte.',
  INVALID_REDIRECT_URL: 'O endereço de retorno não é permitido. Fale com o suporte.',
  [TOO_MANY_ATTEMPTS_CODE]: 'Muitas tentativas para este e-mail. Aguarde alguns minutos e tente de novo.',
  // The organization plugin's invitation routes.
  YOU_ARE_NOT_THE_RECIPIENT_OF_THE_INVITATION:
    'Este convite foi enviado para outro e-mail. Entre com o e-mail convidado.',
  EMAIL_VERIFICATION_REQUIRED_FOR_INVITATION:
    'Confirme seu e-mail para ver o convite. Abra o link que enviamos para você.',
  EMAIL_VERIFICATION_REQUIRED_BEFORE_ACCEPTING_OR_REJECTING_INVITATION:
    'Confirme seu e-mail para responder ao convite. Abra o link que enviamos para você.',
  INVITATION_NOT_FOUND: 'Este convite não vale mais: ele expirou, foi cancelado ou já foi respondido.',
  INVITER_IS_NO_LONGER_A_MEMBER_OF_THE_ORGANIZATION: 'Quem enviou este convite não faz mais parte da organização.',
  ORGANIZATION_MEMBERSHIP_LIMIT_REACHED: 'A organização chegou ao limite de membros.',
}

/** The code of a sign-up whose email is already registered: the one error shown on a field (`email`). */
export const EMAIL_TAKEN_CODE = 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL'

/** The code of a reset link that is unknown, expired or already used (`resetPassword`). */
export const INVALID_TOKEN_CODE = 'INVALID_TOKEN'

/**
 * The message of a client call that never reached the api (`fetch` failed: no network, the api down, CORS refused),
 * which every client action resolves to instead of throwing.
 */
export const NETWORK_ERROR_MESSAGE = 'Sem conexão com o servidor. Tente de novo.'

/**
 * Better Auth's rate limiter answers 429 with an English message and no code. Its windows go from 10 s (sign-in,
 * sign-up) to 60 s (reset request), so the text names no duration.
 */
const TOO_MANY_REQUESTS = 429
const TOO_MANY_REQUESTS_MESSAGE = 'Muitas tentativas seguidas. Aguarde alguns instantes e tente de novo.'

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
