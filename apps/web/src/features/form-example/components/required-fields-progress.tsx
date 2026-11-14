import type { FormExampleFormApi } from '../hooks/use-form-example-form'
import { countCompletedRequiredFields, REQUIRED_FIELD_COUNT } from '../lib/required-fields'

type RequiredFieldsProgressProps = {
  form: FormExampleFormApi
}

/** Re-renders only when the count changes: the selector returns a number. */
export function RequiredFieldsProgress({ form }: RequiredFieldsProgressProps) {
  return (
    <form.Subscribe selector={(state) => countCompletedRequiredFields(state.values)}>
      {(completed) => (
        <p aria-live="polite" className="text-muted-foreground text-sm">
          {completed} of {REQUIRED_FIELD_COUNT} required fields complete
        </p>
      )}
    </form.Subscribe>
  )
}
