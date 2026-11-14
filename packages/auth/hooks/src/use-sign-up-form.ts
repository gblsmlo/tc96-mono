import { revalidateLogic, useForm } from '@tanstack/react-form'
import { signUpWithEmail } from '@tc96/auth-actions'
import type { AuthFormOptions } from './use-sign-in-form'

/**
 * The sign-up form on TanStack Form: name, email and password, validated by `revalidateLogic()`. The submit calls
 * `signUpWithEmail` with the values as typed (the action trims name and email), then `onSuccess`, or `onError` with
 * the failed `AuthResult`. An email already registered (`field: 'email'`) also lands on the `email` field, in its
 * `errorMap.onSubmit`, so the form shows it there. No toast, no navigation.
 */
export function useSignUpForm({ client, onSuccess, onError }: AuthFormOptions) {
  return useForm({
    defaultValues: { name: '', email: '', password: '' },
    validationLogic: revalidateLogic(),
    onSubmit: async ({ value, formApi }) => {
      const result = await signUpWithEmail(client, value)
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
      onSuccess?.()
    },
  })
}

/** The form API `useSignUpForm` returns. */
export type SignUpFormApi = ReturnType<typeof useSignUpForm>
