import { type AuthClient, authFeedback } from '@tc96/auth-actions'
import { type AuthFailure, useRequestPasswordResetForm } from '@tc96/auth-hooks'
import { validateEmail } from '@tc96/auth-schemas/validators'
import { useId } from 'react'
import type { AuthFormLabels } from './auth-form-labels'
import { useAuthFormsUi } from './auth-forms-provider'
import { mergeAuthFormLabels } from './merge-auth-form-labels'
import { SubmitButton } from './submit-button'

export type RequestPasswordResetFormProps = {
  /** The Better Auth client (`createAuthClient` of `@tc96/auth-hooks`). */
  client: AuthClient
  /**
   * The absolute URL of the page that sets the new password (the web's `/reset-password`), on an origin Better Auth
   * trusts: the link in the email ends there, with `?token=`.
   */
  redirectTo: string
  /**
   * After the request is taken, the same whether the account exists or not: the consumer shows a "check your email"
   * screen, and must not tell whether the account exists.
   */
  onSuccess: () => void
  /** After a failure, once the form has notified it. */
  onError?: (result: AuthFailure) => void
  /** Texts over the pt-BR defaults (`defaultAuthFormLabels`). */
  labels?: Partial<AuthFormLabels>
  /** Whether success notifies `authFeedback.requestPasswordReset.success` (default `true`); the failure toast stays. */
  notifySuccess?: boolean
}

/**
 * The form that asks for a password reset link: the email, with the consumer's UI from `AuthFormsProvider` (it throws
 * outside one). On success it notifies `authFeedback.requestPasswordReset.success` (unless `notifySuccess` is `false`)
 * and calls `onSuccess`; on failure it notifies `authFeedback.requestPasswordReset.failure(message)` and calls
 * `onError`. The input points its `aria-describedby` at the field's error. Without `ui.notify`, no toast.
 */
export function RequestPasswordResetForm({
  client,
  redirectTo,
  onSuccess,
  onError,
  labels,
  notifySuccess = true,
}: RequestPasswordResetFormProps) {
  const ui = useAuthFormsUi()
  const { Form, Field, FieldLabel, FieldError, Input } = ui
  const text = mergeAuthFormLabels(labels)
  const emailErrorId = `${useId()}-email-error`
  const form = useRequestPasswordResetForm({
    client,
    redirectTo,
    onSuccess: () => {
      if (notifySuccess) ui.notify?.(authFeedback.requestPasswordReset.success)
      onSuccess()
    },
    onError: (result) => {
      ui.notify?.(authFeedback.requestPasswordReset.failure(result.message))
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
        {(field) => {
          const error = field.state.meta.errors[0]
          return (
            <Field invalid={Boolean(error)} name={field.name}>
              <FieldLabel>{text.email}</FieldLabel>
              <Input
                aria-describedby={error ? emailErrorId : undefined}
                aria-invalid={error ? true : undefined}
                autoComplete="email"
                inputMode="email"
                onBlur={field.handleBlur}
                onChange={(event) => field.handleChange(event.target.value)}
                placeholder={text.emailPlaceholder}
                type="email"
                value={field.state.value}
              />
              {error ? (
                <FieldError id={emailErrorId} match>
                  {error}
                </FieldError>
              ) : null}
            </Field>
          )
        }}
      </form.Field>

      <SubmitButton form={form} label={text.requestPasswordReset} />
    </Form>
  )
}
