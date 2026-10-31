import { Field, FieldError, FieldLabel } from '@tc96/ui/field'
import type { ReactNode } from 'react'

type FieldRowProps = {
  label: string
  /** The field's validation message; the row is marked invalid while it is set. */
  error?: string
  children: ReactNode
}

/** One labelled form field with its error line. */
export function FieldRow({ label, error, children }: FieldRowProps) {
  return (
    <Field invalid={Boolean(error)}>
      <FieldLabel>{label}</FieldLabel>
      {children}
      <FieldError match={Boolean(error)} role="alert">
        {error}
      </FieldError>
    </Field>
  )
}
