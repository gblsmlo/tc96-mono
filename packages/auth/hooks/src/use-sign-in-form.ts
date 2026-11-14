import { revalidateLogic, useForm } from '@tanstack/react-form'
import { type AuthClient, type AuthResult, signInWithEmail } from '@tc96/auth-actions'

/** A failed action: the `AuthResult` with `ok: false`, its pt-BR `message` ready to show. */
export type AuthFailure = Extract<AuthResult, { ok: false }>

/** What a form hook receives: the Better Auth client and what to do after the submit. */
export type AuthFormOptions = {
  client: AuthClient
  /** Called after a successful submit: the consumer decides where to go (the hook never navigates). */
  onSuccess?: () => void
  /** Called with the failed `AuthResult`: the consumer decides how to tell (the hook never shows a toast). */
  onError?: (result: AuthFailure) => void
}

/**
 * The sign-in form on TanStack Form: email and password, validated by `revalidateLogic()` (the errors show after the
 * first submit and revalidate on change). The submit calls `signInWithEmail` with the values as typed (the action
 * trims the email), then `onSuccess`, or `onError` with the failed `AuthResult`. No toast, no navigation.
 */
export function useSignInForm({ client, onSuccess, onError }: AuthFormOptions) {
  return useForm({
    defaultValues: { email: '', password: '' },
    validationLogic: revalidateLogic(),
    onSubmit: async ({ value }) => {
      const result = await signInWithEmail(client, value)
      if (!result.ok) return onError?.(result)
      onSuccess?.()
    },
  })
}

/** The form API `useSignInForm` returns (`form.Field`, `form.Subscribe`, `form.handleSubmit`, …). */
export type SignInFormApi = ReturnType<typeof useSignInForm>
