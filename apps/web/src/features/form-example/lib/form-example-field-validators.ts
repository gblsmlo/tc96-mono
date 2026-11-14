import type { AnyFieldApi } from '@tanstack/react-form'
import { emailTakenMessage, isEmailAvailable } from './email-availability'
import { formExampleAddressSchema, formExampleEmailSchema, formExampleNameSchema } from './form-example-schema'

// The per-field validators, each a slice of `formExampleSchema` (Standard Schema), shared by the components and the
// tests. The whole schema still runs on submit (`formExampleFormOptions`).

export const EMAIL_CHECK_DEBOUNCE_MS = 400

/** Name: checked on blur first, so typing the first letter shows no error. */
export const nameFieldValidators = {
  onBlur: formExampleNameSchema,
}

/** Name, once it shows an error: every change checks it again, so a fix clears the error without leaving the field. */
export const nameFieldListeners = {
  onChange: ({ fieldApi }: { fieldApi: AnyFieldApi }) => {
    if (fieldApi.state.meta.errorMap.onBlur) fieldApi.validate('blur')
  },
}

/**
 * Email: the format on every change, then, when it passes and the typing pauses, the availability (a demo list).
 * A change clears the last result at once (the sync check runs first and owns the same `onChange` slot) and aborts a
 * check in flight, so a stale "taken" never lands on a newer value.
 */
export const emailFieldValidators = {
  onChange: formExampleEmailSchema,
  onChangeAsyncDebounceMs: EMAIL_CHECK_DEBOUNCE_MS,
  onChangeAsync: async ({ value, signal }: { value: string; signal: AbortSignal }) =>
    (await isEmailAvailable(value, { signal })) ? undefined : emailTakenMessage,
}

/** ZIP of an address row. */
export const zipFieldValidators = {
  onChange: formExampleAddressSchema.shape.zip,
}
