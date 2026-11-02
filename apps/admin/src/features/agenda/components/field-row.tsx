import { Field, FieldError, FieldLabel } from '@tc96/ui/field'
import type { ReactNode } from 'react'

/** One labelled form field with its error line; the row is invalid while `error` is set. */
export function FieldRow({ children, error, label }: { children: ReactNode; error?: string; label: string }) {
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
