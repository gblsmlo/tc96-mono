import { authFeedback, redirectTo } from '@tc96/auth-actions'
import { AuthFormsProvider, SignInForm } from '@tc96/auth-forms'
import { useRedirectSignedIn } from '@tc96/auth-hooks'
import { Alert, AlertDescription, AlertTitle } from '@tc96/ui/alert'
import { ToastProvider } from '@tc96/ui/toast'
import { Page } from '../../../components/page'
import { SessionCheck } from '../components/session-check'
import { TextLink } from '../components/text-link'
import { useAuthRedirect } from '../hooks/use-auth-redirect'
import { usePasswordResetDone } from '../hooks/use-password-reset-done'
import { authClient } from '../lib/auth-client'
import { authFormsUi } from '../lib/auth-forms-ui'

export function SignInPage() {
  const { target, carry } = useAuthRedirect()
  // True while the session is unknown (the build's HTML and the first render after hydration) or a signed-in visitor is
  // being sent to `target`: the form shows only to a visitor known to have no session, so it never flashes.
  const holding = useRedirectSignedIn(authClient, target)
  // `/reset-password` sends the visitor here once the new password is set: the page says so above the form.
  const resetDone = usePasswordResetDone()

  return (
    <ToastProvider>
      <Page>
        <Page.Header description="Insira suas credenciais para acessar sua conta." title="Entrar" />
        <Page.Body>
          {resetDone ? (
            <Alert role="status" variant="success">
              <AlertTitle>{authFeedback.resetPassword.success.title}</AlertTitle>
              <AlertDescription>{authFeedback.resetPassword.success.description}</AlertDescription>
            </Alert>
          ) : null}
          {holding ? (
            <SessionCheck />
          ) : (
            // A sign-in refused for an email not verified yet (`EMAIL_NOT_VERIFIED`) shows the family's failure toast,
            // whose message tells the visitor to open the link sent to the inbox.
            <AuthFormsProvider ui={authFormsUi}>
              <SignInForm client={authClient} notifySuccess={false} onSuccess={() => redirectTo(target)} />
            </AuthFormsProvider>
          )}
        </Page.Body>
        <Page.Footer className="space-y-2">
          <p className="text-muted-foreground text-sm">
            <TextLink href={`/forgot-password${carry}`}>Esqueceu a senha?</TextLink>
          </p>
          <p className="text-muted-foreground text-sm">
            Ainda não tem uma conta? <TextLink href={`/sign-up${carry}`}>Crie uma</TextLink>
          </p>
        </Page.Footer>
      </Page>
    </ToastProvider>
  )
}
