import { redirectTo } from '@tc96/auth-actions'
import { AuthFormsProvider, SignUpForm } from '@tc96/auth-forms'
import { ToastProvider } from '@tc96/ui/toast'
import { Page } from '../../../components/page'
import { TextLink } from '../../../components/text-link'
import { authClient } from '../lib/auth-client'
import { authFormsUi } from '../lib/auth-forms-ui'

export function SignUpPage() {
  return (
    <ToastProvider>
      <Page>
        <Page.Header description="Crie sua conta para começar a usar a plataforma." title="Criar conta" />
        <Page.Body>
          <AuthFormsProvider ui={authFormsUi}>
            <SignUpForm
              client={authClient}
              notifySuccess={false}
              onSuccess={() => redirectTo(import.meta.env.PUBLIC_ADMIN_URL)}
            />
          </AuthFormsProvider>
        </Page.Body>
        <Page.Footer>
          <p className="text-muted-foreground text-sm">
            Já tem uma conta? <TextLink href="/sign-in">Entrar</TextLink>
          </p>
        </Page.Footer>
      </Page>
    </ToastProvider>
  )
}
