import { describe, expect, test } from 'bun:test'
import { requestPasswordResetInput, resetPasswordInput, resetTokenSchema } from '../src/validators'

const messagesOf = (result: { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } }) =>
  result.error?.issues.map((issue) => [issue.path.join('.'), issue.message]) ?? []

describe('requestPasswordResetInput', () => {
  test('parses a trimmed e-mail', () => {
    expect(requestPasswordResetInput.parse({ email: ' ana@example.com ' })).toEqual({ email: 'ana@example.com' })
  })

  test('refuses a bad e-mail with its message', () => {
    expect(messagesOf(requestPasswordResetInput.safeParse({ email: 'ana@' }))).toEqual([
      ['email', 'Informe um e-mail válido.'],
    ])
  })
})

describe('resetPasswordInput', () => {
  test('parses the token and a password within the limits, both as given', () => {
    expect(resetPasswordInput.parse({ token: 'abc', password: ' 12345678 ' })).toEqual({
      token: 'abc',
      password: ' 12345678 ',
    })
  })

  test('an empty token is an invalid link, and the password follows the sign-up rules', () => {
    expect(messagesOf(resetPasswordInput.safeParse({ token: '', password: 'short' }))).toEqual([
      ['token', 'Este link é inválido ou expirou. Peça um novo.'],
      ['password', 'A senha precisa ter ao menos 8 caracteres.'],
    ])
    expect(messagesOf(resetPasswordInput.safeParse({ token: 't', password: 'x'.repeat(129) }))).toEqual([
      ['password', 'A senha pode ter no máximo 128 caracteres.'],
    ])
  })

  test('resetTokenSchema accepts any non-empty token', () => {
    expect(resetTokenSchema.safeParse('x').success).toBe(true)
    expect(resetTokenSchema.safeParse('').success).toBe(false)
  })
})
