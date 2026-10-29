import { Field, FieldError, FieldLabel } from '@tc96/ui/field'
import { Form } from '@tc96/ui/form'
import { Input } from '@tc96/ui/input'
import { PasswordField } from '../../../components/password-field'
import { useSignInForm } from '../hooks/use-sign-in-form'
import { validateEmailFormat, validateRequiredPassword } from '../lib/validators'
import { SubmitButton } from './submit-button'

export function SignInForm() {
  const form = useSignInForm()

  return (
    <Form
      className="flex flex-col gap-5"
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        event.stopPropagation()
        void form.handleSubmit()
      }}
    >
      <form.Field name="email" validators={{ onDynamic: ({ value }) => validateEmailFormat(value) }}>
        {(field) => (
          <Field invalid={field.state.meta.errors.length > 0} name={field.name}>
            <FieldLabel>Email</FieldLabel>
            <Input
              autoComplete="email"
              inputMode="email"
              onBlur={field.handleBlur}
              onChange={(event) => field.handleChange(event.target.value)}
              placeholder="voce@empresa.com"
              type="email"
              value={field.state.value}
            />
            {field.state.meta.errors[0] ? <FieldError match>{field.state.meta.errors[0]}</FieldError> : null}
          </Field>
        )}
      </form.Field>

      <form.Field name="password" validators={{ onDynamic: ({ value }) => validateRequiredPassword(value) }}>
        {(field) => (
          <Field invalid={field.state.meta.errors.length > 0} name={field.name}>
            <FieldLabel>Senha</FieldLabel>
            <PasswordField
              autoComplete="current-password"
              onBlur={field.handleBlur}
              onChange={(event) => field.handleChange(event.target.value)}
              placeholder="Sua senha"
              value={field.state.value}
            />
            {field.state.meta.errors[0] ? <FieldError match>{field.state.meta.errors[0]}</FieldError> : null}
          </Field>
        )}
      </form.Field>

      <SubmitButton form={form} label="Entrar" />
    </Form>
  )
}
