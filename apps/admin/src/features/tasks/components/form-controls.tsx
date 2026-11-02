import { Field, FieldDescription, FieldError, FieldLabel } from '@tc96/ui/field'
import { type ComponentProps, type ReactNode, useId } from 'react'

/** One labelled text-like field with its hint and its error line; the row is invalid while `error` is set. */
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

const controlClass =
  'h-9 w-full min-w-0 rounded-lg border border-input bg-background px-3 text-base text-foreground shadow-xs/5 outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/24 aria-invalid:border-destructive/36 disabled:cursor-not-allowed disabled:opacity-64 sm:h-8 sm:text-sm dark:bg-input/32'

type Option = { value: string; label: string }

/**
 * A labelled native `<select>`: the pickers have six values at most, and a native control is the one that reads well
 * on a phone and in a test. The label is tied to the control by id, and the error sits under it with `role="alert"`.
 */
export function SelectRow({
  label,
  options,
  placeholder,
  error,
  description,
  ...props
}: Omit<ComponentProps<'select'>, 'children'> & {
  label: string
  options: readonly Option[]
  placeholder?: string
  error?: string
  description?: string
}) {
  const id = useId()
  return (
    <div className="flex flex-col items-start gap-2">
      <label className="font-medium text-base/4.5 text-foreground sm:text-sm/4" htmlFor={id}>
        {label}
      </label>
      <select aria-invalid={Boolean(error)} className={controlClass} id={id} {...props}>
        {placeholder === undefined ? null : <option value="">{placeholder}</option>}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {description ? <p className="text-muted-foreground text-xs">{description}</p> : null}
      {error ? (
        <p className="text-destructive-foreground text-xs" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  )
}

/** A labelled native checkbox. */
export function CheckboxRow({
  label,
  children,
  ...props
}: Omit<ComponentProps<'input'>, 'type'> & { label: string; children?: ReactNode }) {
  const id = useId()
  return (
    <div className="flex items-center gap-2">
      <input className="size-4 accent-primary" id={id} type="checkbox" {...props} />
      <label className="text-sm" htmlFor={id}>
        {label}
      </label>
      {children}
    </div>
  )
}
