import type { RequestPasswordResetFormApi, ResetPasswordFormApi, SignInFormApi, SignUpFormApi } from '@tc96/auth-hooks'
import { useAuthFormsUi } from './auth-forms-provider'

type SubmitButtonProps = {
  form: SignInFormApi | SignUpFormApi | RequestPasswordResetFormApi | ResetPasswordFormApi
  label: string
}

/** Internal: the submit `Button` of a form, in `loading` while the form submits. */
export function SubmitButton({ form, label }: SubmitButtonProps) {
  const { Button } = useAuthFormsUi()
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
