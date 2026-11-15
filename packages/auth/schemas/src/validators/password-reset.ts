import { z } from 'zod'
import type { SignUpInput } from './credentials'

/**
 * The token of a password reset link: Better Auth adds it to the reset page's URL (`?token=`), and the page passes it
 * on. Empty means the link carried none.
 */
export const resetTokenSchema = z.string().min(1, 'Este link é inválido ou expirou. Peça um novo.')

/** The token check of a reset form: the message of an empty token, or `undefined`. */
export const validateResetToken = (value: string): string | undefined => {
  const result = resetTokenSchema.safeParse(value)
  return result.success ? undefined : result.error.issues[0]?.message
}

/** Asking for a reset link: the account's email, under the sign-up rule (`validateEmail`). */
export type RequestPasswordResetInput = Pick<SignUpInput, 'email'>
/** Setting the new password: the token of the link and the new password, under the sign-up rules (`validatePassword`). */
export type ResetPasswordInput = { token: z.infer<typeof resetTokenSchema> } & Pick<SignUpInput, 'password'>
