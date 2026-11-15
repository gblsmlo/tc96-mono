import { revalidateLogic, useForm } from '@tanstack/react-form'
import { requestPasswordReset } from '@tc96/auth-actions'
import type { AuthFormOptions } from './use-sign-in-form'

/** What `useRequestPasswordResetForm` receives: the options of every form hook, plus the reset page. */
export type RequestPasswordResetFormOptions = AuthFormOptions & {
  /** The absolute URL of the page that sets the new password, where the link in the email ends (`?token=`). */
  redirectTo: string
}

/**
 * The form that asks for a password reset link, on TanStack Form: the email, validated by `revalidateLogic()`. The
 * submit calls `requestPasswordReset` with the email as typed (the action trims it) and `redirectTo`, then `onSuccess`
 * (the same whether the account exists or not), or `onError` with the failed `AuthResult`. No toast, no navigation.
 */
export function useRequestPasswordResetForm({
  client,
  redirectTo,
  onSuccess,
  onError,
}: RequestPasswordResetFormOptions) {
  return useForm({
    defaultValues: { email: '' },
    validationLogic: revalidateLogic(),
    onSubmit: async ({ value }) => {
      const result = await requestPasswordReset(client, value, { redirectTo })
      if (!result.ok) return onError?.(result)
      onSuccess?.()
    },
  })
}

/** The form API `useRequestPasswordResetForm` returns. */
export type RequestPasswordResetFormApi = ReturnType<typeof useRequestPasswordResetForm>
