import { useForm } from '@tanstack/react-form'
import { formExampleFormOptions } from '../lib/form-example-form-options'
import { type FormExampleValues, formExampleSchema } from '../lib/form-example-schema'

/** The form example's TanStack Form instance; `onSubmit` receives the values parsed by the schema (trimmed). */
export function useFormExampleForm(onSubmit: (values: FormExampleValues) => void) {
  return useForm({
    ...formExampleFormOptions,
    onSubmit: ({ value }) => onSubmit(formExampleSchema.parse(value)),
  })
}

export type FormExampleFormApi = ReturnType<typeof useFormExampleForm>
