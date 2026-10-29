import type { SignupFormApi } from '../hooks/use-signup-form'

type SubmitButtonProps = {
  form: SignupFormApi
}

export function SubmitButton({ form }: SubmitButtonProps) {
  return (
    <form.Subscribe selector={(state) => [state.canSubmit, state.isSubmitting] as const}>
      {([canSubmit, isSubmitting]) => (
        <button type="submit" disabled={!canSubmit}>
          {isSubmitting ? 'Submitting…' : 'Create account'}
        </button>
      )}
    </form.Subscribe>
  )
}
