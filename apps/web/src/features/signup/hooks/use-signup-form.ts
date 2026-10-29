import { useForm } from '@tanstack/react-form'
import { defaultSignupFormValues, type SignupFormValues } from '../types'

export function useSignupForm(onSubmit: (values: SignupFormValues) => void) {
  return useForm({
    defaultValues: defaultSignupFormValues,
    onSubmit: ({ value }) => onSubmit(value),
  })
}

export type SignupFormApi = ReturnType<typeof useSignupForm>
