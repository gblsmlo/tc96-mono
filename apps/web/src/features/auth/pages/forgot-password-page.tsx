import { authFeedback } from '@tc96/auth-actions'
import { AuthFormsProvider, RequestPasswordResetForm } from '@tc96/auth-forms'
import { ToastProvider } from '@tc96/ui/toast'
import { useEffect, useRef, useState } from 'react'
import { Page } from '../../../components/page'
import { CheckEmail } from '../components/check-email'
import { TextLink } from '../components/text-link'
import { useAuthRedirect } from '../hooks/use-auth-redirect'
import { useHydrated } from '../../../hooks/use-hydrated'
import { authClient } from '../lib/auth-client'
import { authFormsUi } from '../lib/auth-forms-ui'
import { resetPasswordUrl } from '../lib/password-reset-links'

const sent = authFeedback.requestPasswordReset.success

export function ForgotPasswordPage() {
  const { carry } = useAuthRedirect()
  // The form waits for hydration: before it, a submit would be the native GET of the build's `<form>`, with the email
  // in the URL.
  const hydrated = useHydrated()
  // The web's own `/reset-password`, absolute: where the link of the email ends, with `?token=`. Read from the browser
  // during render (the build has no `window`, and the empty value is never sent), and never rendered, so the build's
  // HTML and the first render in the browser stay the same.
  const redirectTo = typeof window === 'undefined' ? '' : resetPasswordUrl(window.location.origin)
  // The request was taken: the same answer whether the account exists or not, so the screen says only that a link was
  // sent if there is an account.
  const [checkEmail, setCheckEmail] = useState(false)
  // "Usar outro e-mail" brings the form back: its email field takes the focus the screen had.
  const formArea = useRef<HTMLDivElement>(null)
  const [backToForm, setBackToForm] = useState(false)
  useEffect(() => {
    if (backToForm && !checkEmail) formArea.current?.querySelector('input')?.focus()
  }, [backToForm, checkEmail])

  return (
    <ToastProvider>
      <Page>
        {checkEmail ? (
          <Page.Header title={sent.title} />
        ) : (
          <Page.Header
            description="Informe o e-mail da sua conta e enviaremos um link para criar uma nova senha."
            title="Esqueceu a senha?"
          />
        )}
        <Page.Body>
          {checkEmail ? (
            <CheckEmail
              action={{
                label: 'Usar outro e-mail',
                onClick: () => {
                  setBackToForm(true)
                  setCheckEmail(false)
                },
              }}
              hint="Abra o link do e-mail para criar uma nova senha. Se ele não chegar, confira o endereço e a caixa de spam."
              message={sent.description}
              signInHref={`/sign-in${carry}`}
            />
          ) : hydrated ? (
            <div ref={formArea}>
              <AuthFormsProvider ui={authFormsUi}>
                {/* The screen replaces the form with the same neutral text: no toast on top of it. */}
                <RequestPasswordResetForm
                  client={authClient}
                  notifySuccess={false}
                  onSuccess={() => setCheckEmail(true)}
                  redirectTo={redirectTo}
                />
              </AuthFormsProvider>
            </div>
          ) : (
            <p className="text-muted-foreground text-sm" role="status">
              Carregando…
            </p>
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
