import { revalidateLogic, useForm } from '@tanstack/react-form'
import { toastManager } from '@tc96/ui/toast'
import { authClient } from '../lib/auth-client'
import { authErrorMessage, authFeedback } from '../lib/feedback'
import { redirectToAdmin } from '../lib/redirect'

export function useSignInForm() {
  return useForm({
    defaultValues: { email: '', password: '' },
    validationLogic: revalidateLogic(),
    onSubmit: async ({ value }) => {
      const { error } = await authClient.signIn.email({ email: value.email.trim(), password: value.password })
      if (error) {
        toastManager.add(authFeedback.signIn.failure(authErrorMessage(error, 'Não foi possível autenticar.')))
        return
      }
      toastManager.add(authFeedback.signIn.success)
      redirectToAdmin()
    },
  })
}

export type SignInFormApi = ReturnType<typeof useSignInForm>
