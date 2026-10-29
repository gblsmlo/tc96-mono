import { ToastProvider } from '@tc96/ui/toast'
import { Page } from '../../../components/page'
import { TextLink } from '../../../components/text-link'
import { SignUpForm } from '../components/sign-up-form'

export function SignUpPage() {
  return (
    <ToastProvider>
      <Page>
        <Page.Header description="Crie sua conta para começar a usar a plataforma." title="Criar conta" />
        <Page.Body>
          <SignUpForm />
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
