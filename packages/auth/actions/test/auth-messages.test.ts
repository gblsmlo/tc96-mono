import { describe, expect, test } from 'bun:test'
import {
  AUTH_ERROR_MESSAGES,
  authErrorMessage,
  EMAIL_TAKEN_CODE,
  INVALID_TOKEN_CODE,
  NETWORK_ERROR_MESSAGE,
} from '../src/auth-messages'

// Moved from tc96-mono apps/web/test/auth-feedback.test.ts (the authErrorMessage cases), unchanged.
describe('authErrorMessage', () => {
  test('maps a known Better Auth code to its message', () => {
    expect(authErrorMessage({ code: 'INVALID_EMAIL_OR_PASSWORD' }, 'fallback')).toBe('E-mail ou senha incorretos.')
  })

  test('falls back to the error message for an unknown code', () => {
    expect(authErrorMessage({ code: 'SOME_NEW_CODE', message: 'from the server' }, 'fallback')).toBe('from the server')
  })

  test('falls back to the given message with no error', () => {
    expect(authErrorMessage(undefined, 'fallback')).toBe('fallback')
  })

  test('maps the taken-email code to its message', () => {
    expect(authErrorMessage({ code: EMAIL_TAKEN_CODE }, 'fallback')).toBe(
      'Este e-mail já está cadastrado. Tente entrar.',
    )
  })

  test('a known code wins over the server message, and an error with neither falls back', () => {
    expect(authErrorMessage({ code: 'PASSWORD_TOO_SHORT', message: 'Password too short' }, 'fallback')).toBe(
      'A senha precisa ter ao menos 8 caracteres.',
    )
    expect(authErrorMessage({ code: null, message: null }, 'fallback')).toBe('fallback')
    expect(authErrorMessage({}, 'fallback')).toBe('fallback')
  })

  test('a code named like an Object.prototype member is unknown, not a message', () => {
    expect(authErrorMessage({ code: 'constructor', message: 'from the server' }, 'fallback')).toBe('from the server')
    expect(authErrorMessage({ code: 'toString' }, 'fallback')).toBe('fallback')
    expect(authErrorMessage({ code: '__proto__' }, 'fallback')).toBe('fallback')
  })
})

describe('authErrorMessage: the rate limiter', () => {
  const TOO_MANY = 'Muitas tentativas seguidas. Aguarde alguns instantes e tente de novo.'

  test('a 429 without a known code is the pt-BR rate-limit message, over the server message', () => {
    expect(authErrorMessage({ status: 429, message: 'Too many requests. Please try again later.' }, 'fallback')).toBe(
      TOO_MANY,
    )
    expect(authErrorMessage({ status: 429, code: 'SOME_NEW_CODE' }, 'fallback')).toBe(TOO_MANY)
  })

  test('a known code still wins over the status, and another status keeps the server message', () => {
    expect(authErrorMessage({ status: 429, code: 'INVALID_TOKEN' }, 'fallback')).toBe(
      'Este link é inválido ou expirou. Peça um novo.',
    )
    expect(authErrorMessage({ status: 500, message: 'from the server' }, 'fallback')).toBe('from the server')
    expect(authErrorMessage({ status: null }, 'fallback')).toBe('fallback')
  })
})

describe('authErrorMessage: the api codes of @tc96/auth-schemas/errors', () => {
  test('the limit per email (429 TOO_MANY_ATTEMPTS) has its own message, not the rate limiter one', () => {
    expect(authErrorMessage({ code: 'TOO_MANY_ATTEMPTS', status: 429, message: 'Too many failed sign-ins' }, 'x')).toBe(
      'Muitas tentativas para este e-mail. Aguarde alguns minutos e tente de novo.',
    )
  })

  test('a refused origin (403 FORBIDDEN_ORIGIN) has the message of a refused origin', () => {
    expect(authErrorMessage({ code: 'FORBIDDEN_ORIGIN', status: 403, message: 'Forbidden origin' }, 'x')).toBe(
      'Esta página não está autorizada a acessar sua conta. Fale com o suporte.',
    )
  })
})

describe('AUTH_ERROR_MESSAGES', () => {
  test('maps the twenty-two codes of the email, reset, verification, origin checks, sign-in limit and invitations to their pt-BR texts', () => {
    expect(AUTH_ERROR_MESSAGES).toEqual({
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
      INVALID_ORIGIN: 'Esta página não está autorizada a acessar sua conta. Fale com o suporte.',
      INVALID_CALLBACK_URL: 'O endereço de retorno não é permitido. Fale com o suporte.',
      INVALID_REDIRECT_URL: 'O endereço de retorno não é permitido. Fale com o suporte.',
      FORBIDDEN_ORIGIN: 'Esta página não está autorizada a acessar sua conta. Fale com o suporte.',
      TOO_MANY_ATTEMPTS: 'Muitas tentativas para este e-mail. Aguarde alguns minutos e tente de novo.',
      YOU_ARE_NOT_THE_RECIPIENT_OF_THE_INVITATION:
        'Este convite foi enviado para outro e-mail. Entre com o e-mail convidado.',
      EMAIL_VERIFICATION_REQUIRED_FOR_INVITATION:
        'Confirme seu e-mail para ver o convite. Abra o link que enviamos para você.',
      EMAIL_VERIFICATION_REQUIRED_BEFORE_ACCEPTING_OR_REJECTING_INVITATION:
        'Confirme seu e-mail para responder ao convite. Abra o link que enviamos para você.',
      INVITATION_NOT_FOUND: 'Este convite não vale mais: ele expirou, foi cancelado ou já foi respondido.',
      INVITER_IS_NO_LONGER_A_MEMBER_OF_THE_ORGANIZATION: 'Quem enviou este convite não faz mais parte da organização.',
      ORGANIZATION_MEMBERSHIP_LIMIT_REACHED: 'A organização chegou ao limite de membros.',
    })
    expect(EMAIL_TAKEN_CODE).toBe('USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL')
    expect(INVALID_TOKEN_CODE).toBe('INVALID_TOKEN')
    expect(NETWORK_ERROR_MESSAGE).toBe('Sem conexão com o servidor. Tente de novo.')
  })
})
