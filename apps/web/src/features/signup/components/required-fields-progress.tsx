import { useSelector } from '@tanstack/react-store'
import type { SignupFormApi } from '../hooks/use-signup-form'
import { validateEmailFormat, validateName } from '../lib/validators'

type RequiredFieldsProgressProps = {
  form: SignupFormApi
}

const REQUIRED_FIELD_COUNT = 2

export function RequiredFieldsProgress({ form }: RequiredFieldsProgressProps) {
  const [name, email] = useSelector(form.store, (state) => [state.values.name, state.values.email] as const, {
    compare: (a, b) => a[0] === b[0] && a[1] === b[1],
  })

  const completed = [validateName(name) === undefined, validateEmailFormat(email) === undefined].filter(Boolean).length

  return (
    <p aria-live="polite">
      {completed} of {REQUIRED_FIELD_COUNT} required fields complete
    </p>
  )
}
