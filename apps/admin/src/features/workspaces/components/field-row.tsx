import { Field, FieldDescription, FieldError, FieldLabel } from '@tc96/ui/field'
import type { ReactNode } from 'react'

/** One labelled form field with its hint and its error line; the row is invalid while `error` is set. */
export function FieldRow({
  children,
  description,
  error,
  label,
}: {
  children: ReactNode
  description?: string
  error?: string
  label: string
}) {
  return (
    <Field invalid={Boolean(error)}>
      <FieldLabel>{label}</FieldLabel>
      {children}
      {description ? <FieldDescription>{description}</FieldDescription> : null}
      <FieldError match={Boolean(error)} role="alert">
        {error}
      </FieldError>
    </Field>
  )
}
