import { type AuthClient, authFeedback, INVALID_TOKEN_CODE } from '@tc96/auth-actions'
import { type AuthFailure, useResetPasswordForm } from '@tc96/auth-hooks'
import { validatePassword, validateResetToken } from '@tc96/auth-schemas/validators'
import { type ChangeEvent, useId } from 'react'
import type { AuthFormLabels } from './auth-form-labels'
import { useAuthFormsUi } from './auth-forms-provider'
import { mergeAuthFormLabels } from './merge-auth-form-labels'
import { SubmitButton } from './submit-button'

export type ResetPasswordFormProps = {
  /** The Better Auth client (`createAuthClient` of `@tc96/auth-hooks`). */
  client: AuthClient
  /**
   * The token of the reset link: the page reads it from its URL (`?token=`) and passes it here. A page that got
   * `?error=INVALID_TOKEN` (or no token) shows that instead of this form; an empty token still fails the submit with
   * `INVALID_TOKEN` (`validateResetToken`), without calling the api.
   */
  token: string
  /** After the new password is set (no session is opened): the consumer sends the visitor to sign in. */
  onSuccess: () => void
  /**
   * After a failure, once the form has notified it: `result.code === 'INVALID_TOKEN'` (`INVALID_TOKEN_CODE`) for a
   * link that is unknown, expired or already used, when the page may offer to request a new one.
   */
  onError?: (result: AuthFailure) => void
  /** Texts over the pt-BR defaults (`defaultAuthFormLabels`). */
  labels?: Partial<AuthFormLabels>
  /**
   * Whether success notifies `authFeedback.resetPassword.success` (default `true`). Pass `false` when `onSuccess`
   * navigates away: the page unloads in the same tick and nobody sees the toast. The failure toast stays.
   */
  notifySuccess?: boolean
}

/**
 * The form that sets a new password with the token of a reset link: the new password, with the consumer's UI from
 * `AuthFormsProvider` (it throws outside one). On success it notifies `authFeedback.resetPassword.success` (unless
 * `notifySuccess` is `false`) and calls `onSuccess`; on failure (an expired or used link, an empty `token`, no
 * connection) it notifies `authFeedback.resetPassword.failure(message)` and calls `onError`. The input points its
 * `aria-describedby` at the field's error. Without `ui.notify`, no toast.
 */
export function ResetPasswordForm({
  client,
  token,
  onSuccess,
  onError,
  labels,
  notifySuccess = true,
}: ResetPasswordFormProps) {
  const ui = useAuthFormsUi()
  const { Form, Field, FieldLabel, FieldError, Input } = ui
  const PasswordInput = ui.PasswordInput
  const text = mergeAuthFormLabels(labels)
  const passwordErrorId = `${useId()}-password-error`
  const fail = (result: AuthFailure) => {
    ui.notify?.(authFeedback.resetPassword.failure(result.message))
    onError?.(result)
  }
  const form = useResetPasswordForm({
    client,
    token,
    onSuccess: () => {
      if (notifySuccess) ui.notify?.(authFeedback.resetPassword.success)
      onSuccess()
    },
    onError: fail,
  })

  return (
    <Form
      className="flex flex-col gap-5"
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        event.stopPropagation()
        // A link without a token can never succeed: fail as the api would (`INVALID_TOKEN`), without calling it.
        const tokenError = validateResetToken(token)
        if (tokenError) return fail({ ok: false, code: INVALID_TOKEN_CODE, message: tokenError })
        void form.handleSubmit()
      }}
    >
      <form.Field name="password" validators={{ onDynamic: ({ value }) => validatePassword(value) }}>
        {(field) => {
          const error = field.state.meta.errors[0]
          const password = {
            'aria-describedby': error ? passwordErrorId : undefined,
            'aria-invalid': error ? true : undefined,
            autoComplete: 'new-password',
            onBlur: field.handleBlur,
            onChange: (event: ChangeEvent<HTMLInputElement>) => field.handleChange(event.target.value),
            placeholder: text.newPasswordPlaceholder,
            value: field.state.value,
          }
          return (
            <Field invalid={Boolean(error)} name={field.name}>
              <FieldLabel>{text.newPassword}</FieldLabel>
              {PasswordInput ? <PasswordInput {...password} /> : <Input {...password} type="password" />}
              {error ? (
                <FieldError id={passwordErrorId} match>
                  {error}
                </FieldError>
              ) : null}
            </Field>
          )
        }}
      </form.Field>

      <SubmitButton form={form} label={text.resetPassword} />
    </Form>
  )
}
