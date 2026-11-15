import { redirectTo } from '@tc96/auth-actions'
import { AuthFormsProvider, SignInForm } from '@tc96/auth-forms'
import { ToastProvider } from '@tc96/ui/toast'
import { Page } from '../../../components/page'
import { TextLink } from '../../../components/text-link'
import { authClient } from '../lib/auth-client'
import { authFormsUi } from '../lib/auth-forms-ui'

export function SignInPage() {
  return (
    <ToastProvider>
      <Page>
        <Page.Header description="Insira suas credenciais para acessar sua conta." title="Entrar" />
        <Page.Body>
          <AuthFormsProvider ui={authFormsUi}>
            <SignInForm
              client={authClient}
              notifySuccess={false}
              onSuccess={() => redirectTo(import.meta.env.PUBLIC_ADMIN_URL)}
            />
          </AuthFormsProvider>
        </Page.Body>
        <Page.Footer>
          <p className="text-muted-foreground text-sm">
            Ainda não tem uma conta? <TextLink href="/sign-up">Crie uma</TextLink>
          </p>
        </Page.Footer>
      </Page>
    </ToastProvider>
  )
}
