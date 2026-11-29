import { signInWithEmail } from '@tc96/auth-actions'
import { useRedirectSignedIn } from '@tc96/auth-hooks'
import { Login6, type Login6Values } from '@tc96/ui/blocks/application/auth/login-6'
import { useState } from 'react'
import { AuthMedia } from '../components/auth-media'
import { SessionCheck } from '../components/session-check'
import { adminHome } from '../lib/admin-home'
import { authClient } from '../lib/auth-client'
import { type FieldErrors, signInFieldErrors } from '../lib/auth-field-errors'

export function SignInPage() {
  const holding = useRedirectSignedIn(authClient, adminHome)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string>()
  const [fieldErrors, setFieldErrors] = useState<FieldErrors<keyof Login6Values>>()

  if (holding) return <SessionCheck />

  const signIn = async (values: Login6Values) => {
    const invalid = signInFieldErrors(values)
    setFieldErrors(invalid)
    setError(undefined)
    if (invalid) return
    setPending(true)
    const result = await signInWithEmail(authClient, values)
    if (result.ok) return
    setPending(false)
    setError(result.message)
  }

  return (
    <Login6
      error={error}
      fieldErrors={fieldErrors}
      forgotPasswordHref="/forgot-password"
      media={<AuthMedia />}
      onSubmit={(values) => void signIn(values)}
      pending={pending}
      showProviders={false}
      signupHref="/sign-up"
    />
  )
}
