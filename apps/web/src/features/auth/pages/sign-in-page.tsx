import { ToastProvider } from '@tc96/ui/toast'
import { Page } from '../../../components/page'
import { TextLink } from '../../../components/text-link'
import { SignInForm } from '../components/sign-in-form'

export function SignInPage() {
  return (
    <ToastProvider>
      <Page>
        <Page.Header description="Insira suas credenciais para acessar sua conta." title="Entrar" />
        <Page.Body>
          <SignInForm />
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
