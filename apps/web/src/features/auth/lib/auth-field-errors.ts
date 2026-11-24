import { validateEmail, validateName, validatePassword, validateRequiredPassword } from '@tc96/auth-schemas/validators'

export type FieldErrors<TField extends string> = Partial<Record<TField, string>>

function onlyFailed<TField extends string>(
  checks: Record<TField, string | undefined>,
): FieldErrors<TField> | undefined {
  const failed = Object.entries(checks).filter(([, message]) => message !== undefined)
  return failed.length > 0 ? (Object.fromEntries(failed) as FieldErrors<TField>) : undefined
}

export const signInFieldErrors = (values: { email: string; password: string }) =>
  onlyFailed({ email: validateEmail(values.email), password: validateRequiredPassword(values.password) })

export const signUpFieldErrors = (values: { name: string; email: string; password: string }) =>
  onlyFailed({
    name: validateName(values.name),
    email: validateEmail(values.email),
    password: validatePassword(values.password),
  })

export const resetPasswordFieldErrors = (values: { password: string }) =>
  onlyFailed({ password: validatePassword(values.password) })

export const forgotPasswordFieldErrors = (values: { email: string }) =>
  onlyFailed({ email: validateEmail(values.email) })
