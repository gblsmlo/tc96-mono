import { authFeedback } from '@tc96/auth-actions'
import { AuthFormsProvider, RequestPasswordResetForm } from '@tc96/auth-forms'
import { ToastProvider } from '@tc96/ui/toast'
import { useState } from 'react'
import { Page } from '../../../components/page'
import { CheckEmail } from '../components/check-email'
import { TextLink } from '../components/text-link'
import { useAuthRedirect } from '../hooks/use-auth-redirect'
import { authClient } from '../lib/auth-client'
import { authFormsUi } from '../lib/auth-forms-ui'
import { resetPasswordUrl } from '../lib/password-reset-links'

export function ForgotPasswordPage() {
  const { carry } = useAuthRedirect()
  // The web's own `/reset-password`, absolute: where the link of the email ends, with `?token=`. Read from the browser
  // during render (the build has no `window`, and the empty value is never sent), and never rendered, so the build's
  // HTML and the first render in the browser stay the same.
  const redirectTo = typeof window === 'undefined' ? '' : resetPasswordUrl(window.location.origin)
  // The request was taken: the same answer whether the account exists or not, so the screen says only that a link was
  // sent if there is an account.
  const [checkEmail, setCheckEmail] = useState(false)

  return (
    <ToastProvider>
      <Page>
        <Page.Header
          description="Informe o e-mail da sua conta e enviaremos um link para criar uma nova senha."
          title="Esqueceu a senha?"
        />
        <Page.Body>
          {checkEmail ? (
            <CheckEmail
              hint="Abra o link do e-mail para criar uma nova senha. Se ele não chegar, confira a caixa de spam."
              message={authFeedback.requestPasswordReset.success.description}
              signInHref={`/sign-in${carry}`}
            />
          ) : (
            <AuthFormsProvider ui={authFormsUi}>
              {/* The screen replaces the form with the same neutral text: no toast on top of it. */}
              <RequestPasswordResetForm
                client={authClient}
                notifySuccess={false}
                onSuccess={() => setCheckEmail(true)}
                redirectTo={redirectTo}
              />
            </AuthFormsProvider>
          )}
        </Page.Body>
        {checkEmail ? null : (
          <Page.Footer>
            <p className="text-muted-foreground text-sm">
              Lembrou a senha? <TextLink href={`/sign-in${carry}`}>Entrar</TextLink>
            </p>
          </Page.Footer>
        )}
      </Page>
    </ToastProvider>
  )
}
