import { Button } from '@tc96/ui/button'
import type { FormExampleFormApi } from '../hooks/use-form-example-form'

type SubmitButtonProps = {
  form: FormExampleFormApi
}

/** Disabled while the form cannot submit (invalid or validating), in `loading` while it submits. */
export function SubmitButton({ form }: SubmitButtonProps) {
  return (
    <form.Subscribe selector={(state) => [state.canSubmit, state.isSubmitting] as const}>
      {([canSubmit, isSubmitting]) => (
        <div className="grid">
          <Button disabled={!canSubmit} loading={isSubmitting} type="submit">
            {isSubmitting ? 'Submitting…' : 'Submit'}
          </Button>
        </div>
      )}
    </form.Subscribe>
  )
}
