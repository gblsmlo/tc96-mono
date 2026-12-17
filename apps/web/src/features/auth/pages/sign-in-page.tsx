import { signInWithEmail } from '@tc96/auth-actions'
import { useRedirectSignedIn } from '@tc96/auth-hooks'
import { Login6, type Login6Values } from '@tc96/ui/blocks/auth/login-6'
import { useState } from 'react'
import { AuthMedia } from '../components/auth-media'
import { SessionCheck } from '../components/session-check'
import { useInvitationId } from '../hooks/use-invitation-id'
import { adminHome } from '../lib/admin-home'
import { authClient } from '../lib/auth-client'
import { type FieldErrors, signInFieldErrors } from '../lib/auth-field-errors'
import { acceptInvitationUrl, INVITATION_PARAM, withInvitation } from '../lib/invitation-links'

/**
 * `/sign-in`. Signed in, the visitor leaves for the admin home, or, with `?invitation=<id>`, for that invitation's
 * accept page, and the link to sign up keeps the invitation.
 */
export function SignInPage() {
  const invitationId = useInvitationId(INVITATION_PARAM)
  const holding = useRedirectSignedIn(
    authClient,
    invitationId ? acceptInvitationUrl(window.location.origin, invitationId) : adminHome,
  )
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
      signupHref={withInvitation('/sign-up', invitationId)}
    />
  )
}
