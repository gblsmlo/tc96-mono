import { z } from 'zod'
import { emailSchema, passwordSchema } from './credentials'

/**
 * The token of a password reset link: Better Auth adds it to the reset page's URL (`?token=`), and the page passes it
 * on. Empty means the link carried none.
 */
export const resetTokenSchema = z.string().min(1, 'Este link é inválido ou expirou. Peça um novo.')

/** Asking for a reset link: the account's email. */
export const requestPasswordResetInput = z.object({ email: emailSchema })
/** Setting the new password: the token of the link and the new password, under the sign-up rules. */
export const resetPasswordInput = z.object({ token: resetTokenSchema, password: passwordSchema })

export type RequestPasswordResetInput = z.infer<typeof requestPasswordResetInput>
export type ResetPasswordInput = z.infer<typeof resetPasswordInput>
