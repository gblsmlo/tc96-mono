import { z } from 'zod'

const EMAIL_FORMAT = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** Better Auth's default `minPasswordLength` and `maxPasswordLength` for `emailAndPassword`. */
export const MIN_PASSWORD_LENGTH = 8
export const MAX_PASSWORD_LENGTH = 128

/**
 * The one spelling of an email the api keeps and looks up: without the spaces around it and in lower case, so
 * `" Ana@X.com "` and `ana@x.com` reach the same account on sign-up, sign-in and a reset request.
 */
export const normalizeEmail = (email: string): string => email.trim().toLowerCase()

export const emailSchema = z.string().trim().regex(EMAIL_FORMAT, 'Informe um e-mail válido.')
export const nameSchema = z.string().trim().min(1, 'Informe seu nome.')
/** Sign-in only asks for a password: its length is the server's business, not the form's. */
export const requiredPasswordSchema = z.string().min(1, 'Informe sua senha.')
export const passwordSchema = z
  .string()
  .min(MIN_PASSWORD_LENGTH, `A senha precisa ter ao menos ${MIN_PASSWORD_LENGTH} caracteres.`)
  .max(MAX_PASSWORD_LENGTH, `A senha pode ter no máximo ${MAX_PASSWORD_LENGTH} caracteres.`)

export const signInInput = z.object({ email: emailSchema, password: requiredPasswordSchema })
export const signUpInput = z.object({ name: nameSchema, email: emailSchema, password: passwordSchema })

export type SignInInput = z.infer<typeof signInInput>
export type SignUpInput = z.infer<typeof signUpInput>

const firstIssue = (schema: z.ZodType<string>, value: string) => {
  const result = schema.safeParse(value)
  return result.success ? undefined : result.error.issues[0]?.message
}

// Field validators for a form that validates field by field (TanStack Form): the first message, or undefined.
export const validateEmail = (value: string): string | undefined => firstIssue(emailSchema, value)
export const validateName = (value: string): string | undefined => firstIssue(nameSchema, value)
export const validateRequiredPassword = (value: string): string | undefined => firstIssue(requiredPasswordSchema, value)
export const validatePassword = (value: string): string | undefined => firstIssue(passwordSchema, value)
