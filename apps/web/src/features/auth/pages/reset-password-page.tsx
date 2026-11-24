import { redirectTo, resetPassword } from '@tc96/auth-actions'
import { MIN_PASSWORD_LENGTH, validateResetToken } from '@tc96/auth-schemas/validators'
import { ResetPassword6, type ResetPassword6Values } from '@tc96/ui/blocks/application/auth/reset-password-6'
import { useState } from 'react'
import { AuthMedia } from '../components/auth-media'
import { useResetLink } from '../hooks/use-reset-link'
import { authClient } from '../lib/auth-client'
import { type FieldErrors, resetPasswordFieldErrors } from '../lib/auth-field-errors'

export function ResetPasswordPage() {
  const link = useResetLink()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string>()
  const [fieldErrors, setFieldErrors] = useState<FieldErrors<keyof ResetPassword6Values>>()

  if (link === undefined) return null

  const linkError = link.token === null ? validateResetToken('') : undefined

  const reset = async (values: ResetPassword6Values) => {
    const invalid = resetPasswordFieldErrors(values)
    setFieldErrors(invalid)
    setError(undefined)
    if (invalid || link.token === null) return
    setPending(true)
    const result = await resetPassword(authClient, { token: link.token, password: values.password })
    if (result.ok) {
      redirectTo('/sign-in')
      return
    }
    setPending(false)
    setError(result.message)
  }

  return (
    <ResetPassword6
      error={error ?? linkError}
      fieldErrors={fieldErrors}
      labels={linkError ? { backToLogin: 'Pedir um novo link' } : undefined}
      loginHref={linkError ? '/forgot-password' : '/sign-in'}
      media={<AuthMedia />}
      onSubmit={(values) => void reset(values)}
      passwordMinLength={MIN_PASSWORD_LENGTH}
      pending={pending}
    />
  )
}
