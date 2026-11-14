import { Button } from '@tc96/ui/button'
import type { FormExampleFormApi } from '../hooks/use-form-example-form'

type SubmitButtonProps = {
  form: FormExampleFormApi
}

/**
 * Disabled only while the form submits (`loading`). An invalid form stays submittable: the submit shows every error
 * and focuses the first one (`onSubmitInvalid`), instead of a dead button with no reason given.
 */
export function SubmitButton({ form }: SubmitButtonProps) {
  return (
    <form.Subscribe selector={(state) => state.isSubmitting}>
      {(isSubmitting) => (
        <div className="grid">
          <Button loading={isSubmitting} type="submit">
            Submit
          </Button>
        </div>
      )}
    </form.Subscribe>
  )
}
