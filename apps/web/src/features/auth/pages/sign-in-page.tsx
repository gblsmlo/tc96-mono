import { redirectTo } from '@tc96/auth-actions'
import { AuthFormsProvider, SignInForm } from '@tc96/auth-forms'
import { useRedirectSignedIn } from '@tc96/auth-hooks'
import { ToastProvider } from '@tc96/ui/toast'
import { Page } from '../../../components/page'
import { SessionCheck } from '../components/session-check'
import { TextLink } from '../components/text-link'
import { useAuthRedirect } from '../hooks/use-auth-redirect'
import { authClient } from '../lib/auth-client'
import { authFormsUi } from '../lib/auth-forms-ui'

export function SignInPage() {
  const { target, carry } = useAuthRedirect()
  // True while the session is unknown (the build's HTML and the first render after hydration) or a signed-in visitor is
  // being sent to `target`: the form shows only to a visitor known to have no session, so it never flashes.
  const holding = useRedirectSignedIn(authClient, target)

  return (
    <ToastProvider>
      <Page>
        <Page.Header description="Insira suas credenciais para acessar sua conta." title="Entrar" />
        <Page.Body>
          {holding ? (
            <SessionCheck />
          ) : (
            <AuthFormsProvider ui={authFormsUi}>
              <SignInForm client={authClient} notifySuccess={false} onSuccess={() => redirectTo(target)} />
            </AuthFormsProvider>
          )}
        </Page.Body>
        <Page.Footer>
          <p className="text-muted-foreground text-sm">
            Ainda não tem uma conta? <TextLink href={`/sign-up${carry}`}>Crie uma</TextLink>
          </p>
        </Page.Footer>
      </Page>
    </ToastProvider>
  )
}
