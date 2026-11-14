import { formOptions } from '@tanstack/react-form'
import { defaultFormExampleValues, formExampleSchema } from './form-example-schema'
import { focusFirstInvalidField } from './invalid-fields'

/** What the form passes to `handleSubmit`: the `<form>` element, so an invalid submit can move focus. */
export type FormExampleSubmitMeta = {
  formElement: HTMLFormElement | null
}

const defaultSubmitMeta: FormExampleSubmitMeta = { formElement: null }

/**
 * The form-level setup, shared by the hook and the tests: the defaults and the whole schema on submit, the authority
 * that blocks a submit and maps each issue to its field (`addresses[0].zip`). The fields add their own slice of the
 * same schema for earlier feedback (`form-example-field-validators.ts`). An invalid submit focuses the first field
 * with an error.
 */
export const formExampleFormOptions = formOptions({
  defaultValues: defaultFormExampleValues,
  onSubmitMeta: defaultSubmitMeta,
  validators: {
    onSubmit: formExampleSchema,
  },
  onSubmitInvalid: ({ formApi, meta }) => focusFirstInvalidField(meta.formElement, formApi.state.fieldMeta),
})
