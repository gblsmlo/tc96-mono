import { revalidateLogic, useForm } from '@tanstack/react-form'
import { signUpWithEmail } from '@tc96/auth-actions'
import type { AuthFormOptions } from './use-sign-in-form'

/** What `useSignUpForm` receives: the options of every form hook, plus the email verification. */
export type SignUpFormOptions = AuthFormOptions & {
  /**
   * Called instead of `onSuccess` when the account was created without a session and waits for its email to be
   * verified (`verificationRequired`): the consumer tells the visitor to check the inbox, and must not go where a
   * session is needed. Per submit, exactly one of `onSuccess`, `onVerificationRequired` and `onError` runs.
   */
  onVerificationRequired?: () => void
  /** Where the verification link lands once the email is verified (Better Auth's `callbackURL`). */
  callbackURL?: string
}

/**
 * The sign-up form on TanStack Form: name, email and password, validated by `revalidateLogic()`. The submit calls
 * `signUpWithEmail` with the values as typed (the action trims name and email), then `onSuccess` when a session was
 * opened, `onVerificationRequired` when the email must be verified first (never `onSuccess`), or `onError` with the
 * failed `AuthResult`. An email already registered (`field: 'email'`) also lands on the `email` field, in its
 * `errorMap.onSubmit`, so the form shows it there. No toast, no navigation.
 */
export function useSignUpForm({ client, onSuccess, onError, onVerificationRequired, callbackURL }: SignUpFormOptions) {
  return useForm({
    defaultValues: { name: '', email: '', password: '' },
    validationLogic: revalidateLogic(),
    onSubmit: async ({ value, formApi }) => {
      const result = await signUpWithEmail(client, value, { callbackURL })
      if (!result.ok) {
        if (result.field === 'email') {
          // `meta?.`: the field may not be mounted yet (a hook used without its `email` field), as form-core allows.
          formApi.setFieldMeta('email', (meta) => ({
            ...meta,
            errorMap: { ...meta?.errorMap, onSubmit: result.message },
          }))
        }
        return onError?.(result)
      }
      // No session yet: `onSuccess` would send the visitor where a session is needed, so it never runs here.
      if (result.verificationRequired) return onVerificationRequired?.()
      onSuccess?.()
    },
  })
}

/** The form API `useSignUpForm` returns. */
export type SignUpFormApi = ReturnType<typeof useSignUpForm>
