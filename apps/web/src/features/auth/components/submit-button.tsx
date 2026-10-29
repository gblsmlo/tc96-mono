import type { SignInFormApi } from '../hooks/use-sign-in-form'
import type { SignUpFormApi } from '../hooks/use-sign-up-form'

type SubmitButtonProps = {
  form: SignInFormApi | SignUpFormApi
  label: string
  pendingLabel: string
}

export function SubmitButton({ form, label, pendingLabel }: SubmitButtonProps) {
  return (
    <form.Subscribe selector={(state) => [state.canSubmit, state.isSubmitting] as const}>
      {([canSubmit, isSubmitting]) => (
        <button type="submit" disabled={!canSubmit}>
          {isSubmitting ? pendingLabel : label}
        </button>
      )}
    </form.Subscribe>
  )
}
