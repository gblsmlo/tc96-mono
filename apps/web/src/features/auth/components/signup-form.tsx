import { zodResolver } from '@hookform/resolvers/zod'
import { Button } from '@tc96/ui/button'
import { Input } from '@tc96/ui/input'
import { useForm } from 'react-hook-form'
import { PasswordField } from '../../../components/password-field'
import { TextLink } from '../../../components/text-link'
import { useHydrated } from '../hooks/use-hydrated'
import { useRedirectParam } from '../hooks/use-redirect-param'
import { adminRedirectTarget } from '../lib/redirect'
import { type AuthApi, authErrorMessage, genericMessage } from '../lib/errors'
import { type SignupValues, signupSchema } from '../lib/schemas'
import { AuthCard } from './auth-card'
import { FieldRow } from './field-row'

type SignupFormProps = {
  /** `PUBLIC_ADMIN_URL`: the only origin a sign-up may land on. */
  adminUrl: string
  /** The Better Auth client; the island passes the real one. */
  client: AuthApi
  /** Where to go once signed up; defaults to a full page load. */
  navigate?: (url: string) => void
}

const goTo = (url: string) => window.location.assign(url)

export function SignupForm({ adminUrl, client, navigate = goTo }: SignupFormProps) {
  const redirect = useRedirectParam()
  const hydrated = useHydrated()
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<SignupValues>({
    resolver: zodResolver(signupSchema),
    defaultValues: { name: '', email: '', password: '' },
  })

  // The api signs the new user in with the sign-up itself, so the session cookie is set when this resolves.
  const onSubmit = handleSubmit(async (values) => {
    try {
      const { error } = await client.signUp.email(values)
      if (error) return setError('root.server', { message: authErrorMessage(error) })
    } catch {
      return setError('root.server', { message: genericMessage })
    }
    navigate(adminRedirectTarget(redirect, adminUrl))
  })

  const loginHref = redirect ? `/login?redirect=${encodeURIComponent(redirect)}` : '/login'

  return (
    <AuthCard title="Criar conta" description="Cadastre-se para acessar o painel.">
      {/* method="post": a submit before hydration must never put the credentials in the URL (ASVS 14.2.1). */}
      <form className="flex flex-col gap-4" method="post" noValidate onSubmit={onSubmit}>
        <FieldRow label="Nome" error={errors.name?.message}>
          <Input type="text" autoComplete="name" aria-invalid={Boolean(errors.name)} {...register('name')} />
        </FieldRow>
        <FieldRow label="E-mail" error={errors.email?.message}>
          <Input type="email" autoComplete="email" aria-invalid={Boolean(errors.email)} {...register('email')} />
        </FieldRow>
        <FieldRow label="Senha" error={errors.password?.message}>
          <PasswordField
            autoComplete="new-password"
            aria-invalid={Boolean(errors.password)}
            {...register('password')}
          />
        </FieldRow>
        {errors.root?.server && (
          <p role="alert" className="text-destructive-foreground text-sm">
            {errors.root.server.message}
          </p>
        )}
        <Button type="submit" disabled={!hydrated} loading={isSubmitting}>
          Criar conta
        </Button>
      </form>
      <p className="text-muted-foreground text-sm">
        Já tem conta? <TextLink href={loginHref}>Entrar</TextLink>
      </p>
    </AuthCard>
  )
}
