import { revalidateLogic, useForm } from '@tanstack/react-form'
import { toastManager } from '@tc96/ui/toast'
import { authClient } from '../lib/auth-client'
import { authErrorMessage, authFeedback, EMAIL_TAKEN_CODE } from '../lib/feedback'
import { redirectToAdmin } from '../lib/redirect'

export function useSignUpForm() {
  const form = useForm({
    defaultValues: { name: '', email: '', password: '' },
    validationLogic: revalidateLogic(),
    onSubmit: async ({ value }) => {
      const { error } = await authClient.signUp.email({
        name: value.name.trim(),
        email: value.email.trim(),
        password: value.password,
      })
      if (error) {
        const message = authErrorMessage(error, 'Não foi possível criar a conta.')
        if (error.code === EMAIL_TAKEN_CODE) {
          form.setFieldMeta('email', (meta) => ({ ...meta, errorMap: { ...meta.errorMap, onSubmit: message } }))
        }
        toastManager.add(authFeedback.signUp.failure(message))
        return
      }
      toastManager.add(authFeedback.signUp.success)
      redirectToAdmin()
    },
  })

  return form
}

export type SignUpFormApi = ReturnType<typeof useSignUpForm>
