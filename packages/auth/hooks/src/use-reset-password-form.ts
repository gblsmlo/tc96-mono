import { revalidateLogic, useForm } from '@tanstack/react-form'
import { resetPassword } from '@tc96/auth-actions'
import type { AuthFormOptions } from './use-sign-in-form'

/** What `useResetPasswordForm` receives: the options of every form hook, plus the token of the reset link. */
export type ResetPasswordFormOptions = AuthFormOptions & {
  /** The token of the reset link: the page reads it from its URL (`?token=`) and passes it on. */
  token: string
}

/**
 * The form that sets a new password, on TanStack Form: the new password, validated by `revalidateLogic()`. The submit
 * calls `resetPassword` with `token` and the password as typed, then `onSuccess` (no session is opened: the visitor
 * signs in next), or `onError` with the failed `AuthResult`, `code: 'INVALID_TOKEN'` for a link that is unknown,
 * expired or already used. No toast, no navigation.
 */
export function useResetPasswordForm({ client, token, onSuccess, onError }: ResetPasswordFormOptions) {
  return useForm({
    defaultValues: { password: '' },
    validationLogic: revalidateLogic(),
    onSubmit: async ({ value }) => {
      const result = await resetPassword(client, { token, password: value.password })
      if (!result.ok) return onError?.(result)
      onSuccess?.()
    },
  })
}

/** The form API `useResetPasswordForm` returns. */
export type ResetPasswordFormApi = ReturnType<typeof useResetPasswordForm>
