import { useForm } from '@tanstack/react-form'
import { useState } from 'react'
import { authClient } from '../lib/auth-client'
import { authErrorMessage } from '../lib/feedback'

export function useSignUpForm() {
  const [formError, setFormError] = useState<string | undefined>(undefined)

  const form = useForm({
    defaultValues: { name: '', email: '', password: '' },
    onSubmit: async ({ value }) => {
      setFormError(undefined)
      const { error } = await authClient.signUp.email({
        name: value.name,
        email: value.email,
        password: value.password,
      })
      if (error) {
        setFormError(authErrorMessage(error, 'Could not create the account.'))
        return
      }
      window.location.assign('/')
    },
  })

  return { form, formError }
}

export type SignUpFormApi = ReturnType<typeof useSignUpForm>['form']
