import { AUTH_ERROR_MESSAGES, INVALID_TOKEN_CODE, redirectTo } from '@tc96/auth-actions'
import { AuthFormsProvider, ResetPasswordForm } from '@tc96/auth-forms'
import { Alert, AlertDescription, AlertTitle } from '@tc96/ui/alert'
import { ToastProvider } from '@tc96/ui/toast'
import { useState } from 'react'
import { Page } from '../../../components/page'
import { TextLink } from '../components/text-link'
import { useResetLink } from '../hooks/use-reset-link'
import { authClient } from '../lib/auth-client'
import { authFormsUi } from '../lib/auth-forms-ui'
import { signInAfterReset } from '../lib/password-reset-links'

export function ResetPasswordPage() {
  // `undefined` until the link is read, after hydration (the build's HTML is the same with and without a token).
  const link = useResetLink()
  // The api refused the token on submit (unknown, expired or already used): the link is no good any more.
  const [expired, setExpired] = useState(false)
  const token = link?.token ?? null

  return (
    <ToastProvider>
      <Page>
        <Page.Header description="Crie uma nova senha para a sua conta." title="Redefinir senha" />
        <Page.Body>
          {link === undefined ? (
            <p className="text-muted-foreground text-sm" role="status">
              Abrindo o link…
            </p>
          ) : token === null || expired ? (
            <div className="space-y-4">
              <Alert variant="error">
                <AlertTitle>Link inválido</AlertTitle>
                <AlertDescription>{AUTH_ERROR_MESSAGES[INVALID_TOKEN_CODE]}</AlertDescription>
              </Alert>
              <p className="text-sm">
                <TextLink href="/forgot-password">Pedir um novo link</TextLink>
              </p>
            </div>
          ) : (
            <AuthFormsProvider ui={authFormsUi}>
              {/* onSuccess leaves the page: the sign-in says the password changed, so no toast here. */}
              <ResetPasswordForm
                client={authClient}
                notifySuccess={false}
                onError={(result) => {
                  if (result.code === INVALID_TOKEN_CODE) setExpired(true)
                }}
                onSuccess={() => redirectTo(signInAfterReset)}
                token={token}
              />
            </AuthFormsProvider>
          )}
        </Page.Body>
        <Page.Footer>
          <p className="text-muted-foreground text-sm">
            Lembrou a senha? <TextLink href="/sign-in">Entrar</TextLink>
          </p>
        </Page.Footer>
      </Page>
    </ToastProvider>
  )
}
