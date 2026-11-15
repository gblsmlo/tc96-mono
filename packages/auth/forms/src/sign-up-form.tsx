import { type AuthClient, authFeedback } from '@tc96/auth-actions'
import { type AuthFailure, useSignUpForm } from '@tc96/auth-hooks'
import { validateEmail, validateName, validatePassword } from '@tc96/auth-schemas/validators'
import type { ChangeEvent } from 'react'
import type { AuthFormLabels } from './auth-form-labels'
import { useAuthFormsUi } from './auth-forms-provider'
import { mergeAuthFormLabels } from './merge-auth-form-labels'
import { SubmitButton } from './submit-button'

export type SignUpFormProps = {
  /** The Better Auth client (`createAuthClient` of `@tc96/auth-hooks`). */
  client: AuthClient
  /** After creating the account with a session: the consumer decides where to go. */
  onSuccess: () => void
  /**
   * After creating an account that waits for its email to be verified (no session yet), once the form has notified
   * `authFeedback.signUp.verificationRequired`: the consumer shows a "check your email" screen. `onSuccess` never runs
   * on that submit, so the page does not go where a session is needed.
   */
  onVerificationRequired?: () => void
  /** Where the verification link lands once the email is verified (Better Auth's `callbackURL`). */
  callbackURL?: string
  /** After a failure, once the form has notified it. */
  onError?: (result: AuthFailure) => void
  /** Texts over the pt-BR defaults (`defaultAuthFormLabels`). */
  labels?: Partial<AuthFormLabels>
  /**
   * Whether success notifies `authFeedback.signUp.success` (default `true`). Pass `false` when `onSuccess` navigates
   * away (`redirectTo`): the page unloads in the same tick and nobody sees the toast. The failure toast stays, and so
   * does the verification toast: that branch never calls `onSuccess`, so the page stays to show it.
   */
  notifySuccess?: boolean
}

/**
 * The sign-up form: name, email and password, with the consumer's UI from `AuthFormsProvider` (it throws outside
 * one). Each submit ends in exactly one branch: with a session, it notifies `authFeedback.signUp.success` (unless
 * `notifySuccess` is `false`) and calls `onSuccess`; without one (the email must be verified first), it notifies
 * `authFeedback.signUp.verificationRequired` and calls `onVerificationRequired`, never `onSuccess`; on failure it
 * notifies `authFeedback.signUp.failure(message)` and calls `onError`, and an email already registered also shows on
 * the `email` field. Without `ui.notify`, no toast.
 */
export function SignUpForm({
  client,
  onSuccess,
  onVerificationRequired,
  callbackURL,
  onError,
  labels,
  notifySuccess = true,
}: SignUpFormProps) {
  const ui = useAuthFormsUi()
  const { Form, Field, FieldLabel, FieldError, Input } = ui
  const PasswordInput = ui.PasswordInput
  const text = mergeAuthFormLabels(labels)
  const form = useSignUpForm({
    client,
    callbackURL,
    onSuccess: () => {
      if (notifySuccess) ui.notify?.(authFeedback.signUp.success)
      onSuccess()
    },
    onVerificationRequired: () => {
      ui.notify?.(authFeedback.signUp.verificationRequired)
      onVerificationRequired?.()
    },
    onError: (result) => {
      ui.notify?.(authFeedback.signUp.failure(result.message))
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
      <form.Field name="name" validators={{ onDynamic: ({ value }) => validateName(value) }}>
        {(field) => (
          <Field invalid={field.state.meta.errors.length > 0} name={field.name}>
            <FieldLabel>{text.name}</FieldLabel>
            <Input
              autoComplete="name"
              onBlur={field.handleBlur}
              onChange={(event) => field.handleChange(event.target.value)}
              placeholder={text.namePlaceholder}
              type="text"
              value={field.state.value}
            />
            {field.state.meta.errors[0] ? <FieldError match>{field.state.meta.errors[0]}</FieldError> : null}
          </Field>
        )}
      </form.Field>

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

      <form.Field name="password" validators={{ onDynamic: ({ value }) => validatePassword(value) }}>
        {(field) => {
          const password = {
            autoComplete: 'new-password',
            onBlur: field.handleBlur,
            onChange: (event: ChangeEvent<HTMLInputElement>) => field.handleChange(event.target.value),
            placeholder: text.newPasswordPlaceholder,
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

      <SubmitButton form={form} label={text.signUp} />
    </Form>
  )
}
