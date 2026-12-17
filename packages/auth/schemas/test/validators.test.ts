import { describe, expect, test } from 'bun:test'
import {
  emailSchema,
  MAX_PASSWORD_LENGTH,
  MIN_PASSWORD_LENGTH,
  nameSchema,
  normalizeEmail,
  signInInput,
  signUpInput,
  validateEmail,
  validateName,
  validatePassword,
  validateRequiredPassword,
} from '../src/validators'

const messagesOf = (result: { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } }) =>
  result.error?.issues.map((issue) => [issue.path.join('.'), issue.message]) ?? []

describe('password limits', () => {
  test('are the Better Auth defaults', () => {
    expect([MIN_PASSWORD_LENGTH, MAX_PASSWORD_LENGTH]).toEqual([8, 128])
  })
})

describe('normalizeEmail', () => {
  test('drops the spaces around the email and lowers its case, so both spellings are one account', () => {
    expect(normalizeEmail(' Ana@X.com ')).toBe('ana@x.com')
    expect(normalizeEmail('ana@x.com')).toBe('ana@x.com')
  })
})

describe('validateEmail', () => {
  test.each(['', 'ana', 'ana@', 'ana@example', '@example.com', 'ana @example.com', '   '])(
    'refuses %p with the e-mail message',
    (value) => {
      expect(validateEmail(value)).toBe('Informe um e-mail válido.')
    },
  )

  test.each(['ana@example.com', '  ana@example.com  ', 'a.b+c@d.co'])('accepts %p', (value) => {
    expect(validateEmail(value)).toBeUndefined()
  })

  test('trims before validating, and the parsed value is trimmed', () => {
    expect(emailSchema.parse('  ana@example.com\n')).toBe('ana@example.com')
  })
})

describe('validateName', () => {
  test.each(['', '   ', '\t\n'])('refuses %p with the name message', (value) => {
    expect(validateName(value)).toBe('Informe seu nome.')
  })

  test('accepts a name and trims it', () => {
    expect(validateName(' Ana ')).toBeUndefined()
    expect(nameSchema.parse(' Ana ')).toBe('Ana')
  })
})

describe('validateRequiredPassword', () => {
  test('refuses an empty password', () => {
    expect(validateRequiredPassword('')).toBe('Informe sua senha.')
  })

  test.each(['1', '        ', 'x'.repeat(MAX_PASSWORD_LENGTH + 1)])('accepts any non-empty password: %#', (value) => {
    expect(validateRequiredPassword(value)).toBeUndefined()
  })
})

describe('validatePassword', () => {
  test.each([
    ['', 'A senha precisa ter ao menos 8 caracteres.'],
    ['x'.repeat(7), 'A senha precisa ter ao menos 8 caracteres.'],
    ['x'.repeat(129), 'A senha pode ter no máximo 128 caracteres.'],
  ])('refuses a password of %#: %p', (value, message) => {
    expect(validatePassword(value)).toBe(message)
  })

  test.each([8, 128])('accepts a password of exactly %p characters', (length) => {
    expect(validatePassword('x'.repeat(length))).toBeUndefined()
  })
})

describe('signInInput', () => {
  test('parses a trimmed e-mail and a password of any length', () => {
    expect(signInInput.parse({ email: ' ana@example.com ', password: '1' })).toEqual({
      email: 'ana@example.com',
      password: '1',
    })
  })

  test('reports one message per invalid field', () => {
    expect(messagesOf(signInInput.safeParse({ email: 'ana', password: '' }))).toEqual([
      ['email', 'Informe um e-mail válido.'],
      ['password', 'Informe sua senha.'],
    ])
  })
})

describe('signUpInput', () => {
  test('parses a trimmed name and e-mail and a password within the limits', () => {
    expect(signUpInput.parse({ name: ' Ana ', email: ' ana@example.com ', password: 'x'.repeat(8) })).toEqual({
      name: 'Ana',
      email: 'ana@example.com',
      password: 'xxxxxxxx',
    })
  })

  test('reports one message per invalid field', () => {
    expect(messagesOf(signUpInput.safeParse({ name: ' ', email: 'ana@', password: 'short' }))).toEqual([
      ['name', 'Informe seu nome.'],
      ['email', 'Informe um e-mail válido.'],
      ['password', 'A senha precisa ter ao menos 8 caracteres.'],
    ])
  })
})
