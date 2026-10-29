import { useForm } from '@tanstack/react-form'
import { useState } from 'react'
import { authClient } from '../lib/auth-client'
import { authErrorMessage } from '../lib/feedback'

export function useSignInForm() {
  const [formError, setFormError] = useState<string | undefined>(undefined)

  const form = useForm({
    defaultValues: { email: '', password: '' },
    onSubmit: async ({ value }) => {
      setFormError(undefined)
      const { error } = await authClient.signIn.email({ email: value.email, password: value.password })
      if (error) {
        setFormError(authErrorMessage(error, 'Could not sign in.'))
        return
      }
      window.location.assign('/')
    },
  })

  return { form, formError }
}

export type SignInFormApi = ReturnType<typeof useSignInForm>['form']
