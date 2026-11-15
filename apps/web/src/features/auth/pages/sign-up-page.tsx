import { authFeedback, redirectTo } from '@tc96/auth-actions'
import { AuthFormsProvider, SignUpForm } from '@tc96/auth-forms'
import { useRedirectSignedIn } from '@tc96/auth-hooks'
import { ToastProvider } from '@tc96/ui/toast'
import { useState } from 'react'
import { Page } from '../../../components/page'
import { CheckEmail } from '../components/check-email'
import { SessionCheck } from '../components/session-check'
import { TextLink } from '../components/text-link'
import { useAuthRedirect } from '../hooks/use-auth-redirect'
import { authClient } from '../lib/auth-client'
import { authFormsUi } from '../lib/auth-forms-ui'

const verification = authFeedback.signUp.verificationRequired

export function SignUpPage() {
  const { target, carry } = useAuthRedirect()
  // True while the session is unknown (the build's HTML and the first render after hydration) or a signed-in visitor is
  // being sent to `target`: the form shows only to a visitor known to have no session, so it never flashes.
  const holding = useRedirectSignedIn(authClient, target)
  // The account was created and waits for its email to be verified (no session yet): the page stays, in place of the
  // form, with the "confira seu e-mail" screen. A state of this page, not a route: nothing navigates in that branch, and
  // a `/check-email` reached without a sign-up would have nothing to say.
  const [checkEmail, setCheckEmail] = useState(false)

  return (
    <ToastProvider>
      <Page>
        {checkEmail ? (
          // The family's wording, the same title as the verification toast `SignUpForm` shows.
          <Page.Header title={verification.title} />
        ) : (
          <Page.Header description="Crie sua conta para começar a usar a plataforma." title="Criar conta" />
        )}
        <Page.Body>
          {checkEmail ? (
            <CheckEmail
              hint="Abra o link do e-mail para confirmar sua conta e entrar. Se ele não chegar, confira a caixa de spam."
              message={verification.description}
              signInHref={`/sign-in${carry}`}
            />
          ) : holding ? (
            <SessionCheck />
          ) : (
            <AuthFormsProvider ui={authFormsUi}>
              {/* The verification link lands where a session would have gone: the safe ?redirect= or the admin home. */}
              <SignUpForm
                callbackURL={target}
                client={authClient}
                notifySuccess={false}
                onSuccess={() => redirectTo(target)}
                onVerificationRequired={() => setCheckEmail(true)}
              />
            </AuthFormsProvider>
          )}
        </Page.Body>
        {checkEmail ? null : (
          <Page.Footer>
            <p className="text-muted-foreground text-sm">
              Já tem uma conta? <TextLink href={`/sign-in${carry}`}>Entrar</TextLink>
            </p>
          </Page.Footer>
        )}
      </Page>
    </ToastProvider>
  )
}
