import { describe, expect, expectTypeOf, test } from 'bun:test'
import {
  type RequestPasswordResetInput,
  type ResetPasswordInput,
  resetTokenSchema,
  validateResetToken,
} from '../src/validators'

describe('resetTokenSchema and validateResetToken', () => {
  test('accept any non-empty token, as given', () => {
    expect(resetTokenSchema.parse(' abc ')).toBe(' abc ')
    expect(validateResetToken('x')).toBeUndefined()
  })

  test('an empty token is an invalid link, with the pt-BR message', () => {
    expect(resetTokenSchema.safeParse('').success).toBe(false)
    expect(validateResetToken('')).toBe('Este link é inválido ou expirou. Peça um novo.')
  })
})

describe('the reset input types', () => {
  // tsc --noEmit (the typecheck step) is what checks these; at runtime expectTypeOf is a no-op.
  test('are the email, and the token with the password', () => {
    expectTypeOf<RequestPasswordResetInput>().toEqualTypeOf<{ email: string }>()
    expectTypeOf<ResetPasswordInput>().toExtend<{ token: string; password: string }>()
    expectTypeOf<{ token: string; password: string }>().toExtend<ResetPasswordInput>()
  })
})
