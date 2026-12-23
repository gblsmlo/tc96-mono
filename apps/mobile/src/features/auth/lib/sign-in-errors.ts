import { type SignInInput, validateEmail, validateRequiredPassword } from '@tc96/auth-schemas/validators'

/** The first message of each invalid field of the sign-in form, or undefined when the form can be sent. */
export const signInErrors = (values: SignInInput): Partial<Record<keyof SignInInput, string>> | undefined => {
  const email = validateEmail(values.email)
  const password = validateRequiredPassword(values.password)
  if (!email && !password) return undefined
  return { ...(email && { email }), ...(password && { password }) }
}
