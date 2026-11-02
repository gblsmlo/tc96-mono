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
import { type LoginValues, loginSchema } from '../lib/schemas'
import { AuthCard } from './auth-card'
import { FieldRow } from './field-row'

type LoginFormProps = {
  /** `PUBLIC_ADMIN_URL`: the only origin a sign-in may land on. */
  adminUrl: string
  /** The Better Auth client; the island passes the real one. */
  client: AuthApi
  /** Where to go once signed in; defaults to a full page load. */
  navigate?: (url: string) => void
}

const goTo = (url: string) => window.location.assign(url)

export function LoginForm({ adminUrl, client, navigate = goTo }: LoginFormProps) {
  const redirect = useRedirectParam()
  const hydrated = useHydrated()
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  })

  const onSubmit = handleSubmit(async (values) => {
    try {
      const { error } = await client.signIn.email(values)
      if (error) return setError('root.server', { message: authErrorMessage(error) })
    } catch {
      return setError('root.server', { message: genericMessage })
    }
    navigate(adminRedirectTarget(redirect, adminUrl))
  })

  const signupHref = redirect ? `/signup?redirect=${encodeURIComponent(redirect)}` : '/signup'

  return (
    <AuthCard title="Entrar" description="Acesse sua conta para continuar.">
      {/* method="post": a submit before hydration must never put the credentials in the URL (ASVS 14.2.1). */}
      <form className="flex flex-col gap-4" method="post" noValidate onSubmit={onSubmit}>
        <FieldRow label="E-mail" error={errors.email?.message}>
          <Input type="email" autoComplete="email" aria-invalid={Boolean(errors.email)} {...register('email')} />
        </FieldRow>
        <FieldRow label="Senha" error={errors.password?.message}>
          <PasswordField
            autoComplete="current-password"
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
          Entrar
        </Button>
      </form>
      <p className="text-muted-foreground text-sm">
        Ainda não tem conta? <TextLink href={signupHref}>Criar conta</TextLink>
      </p>
    </AuthCard>
  )
}
