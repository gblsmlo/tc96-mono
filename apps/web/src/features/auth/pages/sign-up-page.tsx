import { signUpWithEmail } from '@tc96/auth-actions'
import { useRedirectSignedIn } from '@tc96/auth-hooks'
import { MIN_PASSWORD_LENGTH } from '@tc96/auth-schemas/validators'
import { Signup6, type Signup6Values } from '@tc96/ui/blocks/auth/signup-6'
import { useState } from 'react'
import { AuthMedia } from '../components/auth-media'
import { CheckEmail } from '../components/check-email'
import { SessionCheck } from '../components/session-check'
import { useInvitationId } from '../hooks/use-invitation-id'
import { adminHome } from '../lib/admin-home'
import { authClient } from '../lib/auth-client'
import { type FieldErrors, signUpFieldErrors } from '../lib/auth-field-errors'
import { acceptInvitationUrl, INVITATION_PARAM, withInvitation } from '../lib/invitation-links'

/**
 * `/sign-up`. The verification link lands on the admin home; with `?invitation=<id>` (the sign-up through an
 * invitation) it lands on that invitation's accept page instead, so the new account answers the invitation before
 * the admin's onboarding could create an organization of its own. The link to sign in keeps the invitation.
 */
export function SignUpPage() {
  const invitationId = useInvitationId(INVITATION_PARAM)
  const landing = invitationId ? acceptInvitationUrl(window.location.origin, invitationId) : adminHome
  const holding = useRedirectSignedIn(authClient, landing)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string>()
  const [fieldErrors, setFieldErrors] = useState<FieldErrors<keyof Signup6Values>>()
  const [verificationRequired, setVerificationRequired] = useState(false)

  if (verificationRequired) return <CheckEmail signInHref={withInvitation('/sign-in', invitationId)} />
  if (holding) return <SessionCheck />

  const signUp = async (values: Signup6Values) => {
    const invalid = signUpFieldErrors(values)
    setFieldErrors(invalid)
    setError(undefined)
    if (invalid) return
    setPending(true)
    const result = await signUpWithEmail(authClient, values, { callbackURL: landing })
    if (result.ok && result.verificationRequired) {
      setVerificationRequired(true)
      return
    }
    if (result.ok) return
    setPending(false)
    setError(result.message)
  }

  return (
    <Signup6
      error={error}
      fieldErrors={fieldErrors}
      loginHref={withInvitation('/sign-in', invitationId)}
      media={<AuthMedia />}
      onSubmit={(values) => void signUp(values)}
      passwordMinLength={MIN_PASSWORD_LENGTH}
      pending={pending}
      showProviders={false}
    />
  )
}
