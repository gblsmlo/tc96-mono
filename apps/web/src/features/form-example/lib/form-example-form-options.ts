import { formOptions } from '@tanstack/react-form'
import { defaultFormExampleValues, formExampleSchema } from './form-example-schema'

/**
 * The form-level setup, shared by the hook and the tests: the defaults and the whole schema on submit, the authority
 * that blocks a submit and maps each issue to its field (`addresses[0].zip`). The fields add their own slice of the
 * same schema for earlier feedback.
 */
export const formExampleFormOptions = formOptions({
  defaultValues: defaultFormExampleValues,
  validators: {
    onSubmit: formExampleSchema,
  },
})
