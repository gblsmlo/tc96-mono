import { type AuthClient, authFeedback } from '@tc96/auth-actions'
import { type AuthFailure, useSignInForm } from '@tc96/auth-hooks'
import { validateEmail, validateRequiredPassword } from '@tc96/auth-schemas/validators'
import type { ChangeEvent } from 'react'
import type { AuthFormLabels } from './auth-form-labels'
import { useAuthFormsUi } from './auth-forms-provider'
import { mergeAuthFormLabels } from './merge-auth-form-labels'
import { SubmitButton } from './submit-button'

export type SignInFormProps = {
  /** The Better Auth client (`createAuthClient` of `@tc96/auth-hooks`). */
  client: AuthClient
  /** After signing in: the consumer decides where to go (`redirectTo(adminUrl)`, say). */
  onSuccess: () => void
  /** After a failure, once the form has notified it. */
  onError?: (result: AuthFailure) => void
  /** Texts over the pt-BR defaults (`defaultAuthFormLabels`). */
  labels?: Partial<AuthFormLabels>
  /**
   * Whether success notifies `authFeedback.signIn.success` (default `true`). Pass `false` when `onSuccess` navigates
   * away (`redirectTo`): the page unloads in the same tick and nobody sees the toast. The failure toast stays.
   */
  notifySuccess?: boolean
}

/**
 * The sign-in form: email and password, with the consumer's UI from `AuthFormsProvider` (it throws outside one).
 * On success it notifies `authFeedback.signIn.success` (unless `notifySuccess` is `false`) and calls `onSuccess`; on
 * failure it notifies `authFeedback.signIn.failure(message)` and calls `onError`. Without `ui.notify`, no toast.
 */
export function SignInForm({ client, onSuccess, onError, labels, notifySuccess = true }: SignInFormProps) {
  const ui = useAuthFormsUi()
  const { Form, Field, FieldLabel, FieldError, Input } = ui
  const PasswordInput = ui.PasswordInput
  const text = mergeAuthFormLabels(labels)
  const form = useSignInForm({
    client,
    onSuccess: () => {
      if (notifySuccess) ui.notify?.(authFeedback.signIn.success)
      onSuccess()
    },
    onError: (result) => {
      ui.notify?.(authFeedback.signIn.failure(result.message))
      onError?.(result)
    },
  })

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
      <form.Field name="email" validators={{ onDynamic: ({ value }) => validateEmail(value) }}>
        {(field) => (
          <Field invalid={field.state.meta.errors.length > 0} name={field.name}>
            <FieldLabel>{text.email}</FieldLabel>
            <Input
              autoComplete="email"
              inputMode="email"
              onBlur={field.handleBlur}
              onChange={(event) => field.handleChange(event.target.value)}
              placeholder={text.emailPlaceholder}
              type="email"
              value={field.state.value}
            />
            {field.state.meta.errors[0] ? <FieldError match>{field.state.meta.errors[0]}</FieldError> : null}
          </Field>
        )}
      </form.Field>

      <form.Field name="password" validators={{ onDynamic: ({ value }) => validateRequiredPassword(value) }}>
        {(field) => {
          const password = {
            autoComplete: 'current-password',
            onBlur: field.handleBlur,
            onChange: (event: ChangeEvent<HTMLInputElement>) => field.handleChange(event.target.value),
            placeholder: text.passwordPlaceholder,
            value: field.state.value,
          }
          return (
            <Field invalid={field.state.meta.errors.length > 0} name={field.name}>
              <FieldLabel>{text.password}</FieldLabel>
              {PasswordInput ? <PasswordInput {...password} /> : <Input {...password} type="password" />}
              {field.state.meta.errors[0] ? <FieldError match>{field.state.meta.errors[0]}</FieldError> : null}
            </Field>
          )
        }}
      </form.Field>

      <SubmitButton form={form} label={text.signIn} />
    </Form>
  )
}
