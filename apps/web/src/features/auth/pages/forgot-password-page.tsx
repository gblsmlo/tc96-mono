import { requestPasswordReset } from '@tc96/auth-actions'
import {
  ForgotPassword6,
  type ForgotPassword6Labels,
  type ForgotPassword6Values,
} from '@tc96/ui/blocks/auth/forgot-password-6'
import { useState } from 'react'
import { AuthMedia } from '../components/auth-media'
import { authClient } from '../lib/auth-client'
import { type FieldErrors, forgotPasswordFieldErrors } from '../lib/auth-field-errors'
import { resetPasswordUrl } from '../lib/password-reset-links'

// The block's default confirmation says the link was sent, which tells whether the account exists.
const neutralSentLabels: Partial<ForgotPassword6Labels> = {
  sentDescription: (destination) =>
    destination
      ? `Se houver uma conta com ${destination}, enviamos um link para redefinir a senha.`
      : 'Se houver uma conta com esse e-mail, enviamos um link para redefinir a senha.',
  sentTitle: 'Confira seu e-mail',
}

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
      labels={neutralSentLabels}
      loginHref="/sign-in"
      media={<AuthMedia />}
      onResend={sentTo === undefined ? undefined : () => void request({ email: sentTo })}
      onSubmit={(values) => void request(values)}
      pending={pending}
      sent={sentTo !== undefined}
    />
  )
}
