import { redirectTo, signUpWithEmail } from '@tc96/auth-actions'
import { useRedirectSignedIn } from '@tc96/auth-hooks'
import { MIN_PASSWORD_LENGTH } from '@tc96/auth-schemas/validators'
import { Signup6, type Signup6Values } from '@tc96/ui/blocks/application/auth/signup-6'
import { useState } from 'react'
import { AuthMedia } from '../components/auth-media'
import { CheckEmail } from '../components/check-email'
import { SessionCheck } from '../components/session-check'
import { useAuthRedirect } from '../hooks/use-auth-redirect'
import { authClient } from '../lib/auth-client'
import { type FieldErrors, signUpFieldErrors } from '../lib/auth-field-errors'

export function SignUpPage() {
  const { target, carry } = useAuthRedirect()
  const holding = useRedirectSignedIn(authClient, target)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string>()
  const [fieldErrors, setFieldErrors] = useState<FieldErrors<keyof Signup6Values>>()
  const [verificationRequired, setVerificationRequired] = useState(false)

  if (verificationRequired) return <CheckEmail signInHref={`/sign-in${carry}`} />
  if (holding) return <SessionCheck />

  const signUp = async (values: Signup6Values) => {
    const invalid = signUpFieldErrors(values)
    setFieldErrors(invalid)
    setError(undefined)
    if (invalid) return
    setPending(true)
    const result = await signUpWithEmail(authClient, values, { callbackURL: target })
    if (result.ok && result.verificationRequired) {
      setVerificationRequired(true)
      return
    }
    if (result.ok) {
      redirectTo(target)
      return
    }
    setPending(false)
    if (result.field === 'email') setFieldErrors({ email: result.message })
    else setError(result.message)
  }

  return (
    <Signup6
      error={error}
      fieldErrors={fieldErrors}
      loginHref={`/sign-in${carry}`}
      media={<AuthMedia />}
      onSubmit={(values) => void signUp(values)}
      passwordMinLength={MIN_PASSWORD_LENGTH}
      pending={pending}
      showProviders={false}
    />
  )
}
