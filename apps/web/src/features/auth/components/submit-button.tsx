import { Button } from '@tc96/ui/button'
import type { SignInFormApi } from '../hooks/use-sign-in-form'
import type { SignUpFormApi } from '../hooks/use-sign-up-form'

type SubmitButtonProps = {
  form: SignInFormApi | SignUpFormApi
  label: string
}

export function SubmitButton({ form, label }: SubmitButtonProps) {
  return (
    <form.Subscribe selector={(state) => state.isSubmitting}>
      {(isSubmitting) => (
        <div className="grid">
          <Button loading={isSubmitting} type="submit">
            {label}
          </Button>
        </div>
      )}
    </form.Subscribe>
  )
}
