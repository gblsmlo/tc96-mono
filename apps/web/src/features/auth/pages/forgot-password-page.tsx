import { requestPasswordReset } from '@tc96/auth-actions'
import { ForgotPassword6, type ForgotPassword6Values } from '@tc96/ui/blocks/application/auth/forgot-password-6'
import { useState } from 'react'
import { AuthMedia } from '../components/auth-media'
import { authClient } from '../lib/auth-client'
import { type FieldErrors, forgotPasswordFieldErrors } from '../lib/auth-field-errors'
import { resetPasswordUrl } from '../lib/password-reset-links'

export function ForgotPasswordPage() {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string>()
  const [fieldErrors, setFieldErrors] = useState<FieldErrors<keyof ForgotPassword6Values>>()
  const [sentTo, setSentTo] = useState<string>()

  const request = async (values: ForgotPassword6Values) => {
    const invalid = forgotPasswordFieldErrors(values)
    setFieldErrors(invalid)
    setError(undefined)
    if (invalid) return
    setPending(true)
    const result = await requestPasswordReset(authClient, values, {
      redirectTo: resetPasswordUrl(window.location.origin),
    })
    setPending(false)
    if (result.ok) setSentTo(values.email.trim())
    else setError(result.message)
  }

  return (
    <ForgotPassword6
      destination={sentTo}
      error={error}
      fieldErrors={fieldErrors}
      loginHref="/sign-in"
      media={<AuthMedia />}
      onReset={() => setSentTo(undefined)}
      onSubmit={(values) => void request(values)}
      pending={pending}
      sent={sentTo !== undefined}
    />
  )
}
